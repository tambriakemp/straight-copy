// SureCart webhook → create onboarding invite + email link
// Public endpoint (verify_jwt = false). Verifies SureCart signature.

import { createClient } from 'npm:@supabase/supabase-js@2.45.0'
import { seedWebDevTasks } from '../_shared/web-dev-tasks.ts'
import { markDealWonFromDepositPaid } from '../_shared/proposal-deal-sync.ts'
import { onboardingInviteSource } from '../_shared/onboarding-invite-source.ts'
import {
  webDevProvisioningEnabledFrom,
  type ProvisioningSwitchRow,
} from '../_shared/webdev-provisioning-switch.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-webhook-signature, x-webhook-timestamp, x-surecart-signature',
}


// Map SureCart product IDs → tier. Edit these to match your SureCart products.
// Anything not listed defaults to "launch".
const PRODUCT_TIER_MAP: Record<string, 'launch' | 'growth'> = {
  '4e9d2ca6-2011-4541-9a45-b02291d76abf': 'launch',
  'b23d2c69-5584-434f-8589-cc27acaa6cba': 'growth',
}

const WEB_DEV_PRODUCT_ID = '5b5d573d-f503-4966-bdd8-9b054eca6856'

const SITE_URL = 'https://cre8visions.com'

// Only the one read this needs, declared structurally so the switch does not
// add another `any` to this file.
type ProvisioningSwitchReader = {
  from(table: 'app_settings'): {
    select(columns: 'surecart_webdev_provisioning_enabled'): {
      eq(column: 'id', value: number): {
        // PromiseLike, not Promise: the query builder is a thenable and does
        // not carry `catch`/`finally`.
        maybeSingle(): PromiseLike<{
          data: ProvisioningSwitchRow
          error: unknown
        }>
      }
    }
  }
}

// CRE-828: is `/admin` still the one that provisions a Web Development
// purchase? Read per delivery rather than cached, so flipping the switch
// applies to the next payment and not to the next cold start. The decision
// the answer encodes lives in `_shared/webdev-provisioning-switch.ts`, which
// a test can import and this file cannot.
async function webDevProvisioningEnabled(
  supabase: ProvisioningSwitchReader
): Promise<boolean> {
  const { data, error } = await supabase
    .from('app_settings')
    .select('surecart_webdev_provisioning_enabled')
    .eq('id', 1)
    .maybeSingle()
  if (error) {
    console.error('Web Dev: could not read the provisioning switch, staying on', error)
  }
  return webDevProvisioningEnabledFrom(data, error)
}

// Try to pull a subscription id out of an order payload (line_items[].subscription)
function firstSubscriptionFromOrder(data: any): string {
  const items =
    data?.line_items?.data ||
    data?.line_items ||
    data?.checkout?.line_items?.data ||
    []
  if (!Array.isArray(items)) return ''
  for (const it of items) {
    const sid = it?.subscription?.id || it?.subscription_id || it?.subscription
    if (typeof sid === 'string' && sid) return sid
  }
  return ''
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sigBytes = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  return Array.from(new Uint8Array(sigBytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function verifySignature(
  rawBody: string,
  signatureHeader: string | null,
  timestampHeader: string | null,
  secret: string
): Promise<boolean> {
  if (!signatureHeader) return false
  const sig = signatureHeader.trim()

  // SureCart: HMAC-SHA256 hex of `${timestamp}.${rawBody}`, sent in
  // x-webhook-signature. x-webhook-timestamp holds the timestamp.
  const candidatesToCheck: string[] = []
  if (timestampHeader) {
    candidatesToCheck.push(await hmacSha256Hex(secret, `${timestampHeader}.${rawBody}`))
  }
  // Fallbacks: some tooling / older payloads sign the body directly, or use
  // a Stripe-style `t=...,v1=...` header. Accept those too.
  candidatesToCheck.push(await hmacSha256Hex(secret, rawBody))

  let headerSig = sig
  let headerTs: string | null = null
  if (sig.includes('=') && sig.includes(',')) {
    for (const part of sig.split(',')) {
      const [k, v] = part.trim().split('=')
      if (!k || !v) continue
      if (k === 't') headerTs = v
      else if (k.toLowerCase().startsWith('v')) headerSig = v
    }
    if (headerTs) {
      candidatesToCheck.push(await hmacSha256Hex(secret, `${headerTs}.${rawBody}`))
    }
  }

  const matched = candidatesToCheck.some((expected) => timingSafeEqual(headerSig, expected))
  if (!matched) {
    const preview = sig.length > 8 ? `${sig.slice(0, 4)}…${sig.slice(-4)}` : '(short)'
    console.warn(
      `SureCart sig mismatch. header_len=${sig.length} preview=${preview} ts=${timestampHeader ?? 'none'}`
    )
  }
  return matched
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let mismatch = 0
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return mismatch === 0
}


const BREE_EMAIL = 'info@cre8visions.com'

/**
 * Everything that happens once a project_invoices row flips to paid: Bree and
 * the client both get told, and a kickoff item is logged so the next step
 * doesn't rely on anyone having read the email. No Paperclip write key is
 * configured on this site (only a read-only token, used by
 * sync-paperclip-pending) — if that changes, swap the activity_events insert
 * below for a real Paperclip issue.
 */
async function notifyInvoicePaid(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  invRow: { id: string; client_id: string; client_project_id: string; label: string; amount_cents: number; currency: string },
) {
  const { data: client } = await supabase
    .from('clients')
    .select('id, business_name, contact_name, contact_email')
    .eq('id', invRow.client_id)
    .maybeSingle()
  const { data: project } = await supabase
    .from('client_projects')
    .select('name')
    .eq('id', invRow.client_project_id)
    .maybeSingle()

  const amountFormatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: (invRow.currency || 'usd').toUpperCase(),
  }).format(invRow.amount_cents / 100)
  const clientName = client?.business_name || client?.contact_name || 'A client'
  const adminUrl = `https://cre8visions.com/admin/clients/${invRow.client_id}/projects/${invRow.client_project_id}`

  await supabase.from('activity_events').insert({
    kind: 'kickoff',
    title: `Kickoff: ${clientName} — ${invRow.label}`,
    description: `${invRow.label} (${amountFormatted}) was paid on ${project?.name ?? 'a project'}. Ready to move ahead.`,
    client_id: invRow.client_id,
    client_project_id: invRow.client_project_id,
    actor: 'system',
    metadata: { project_invoice_id: invRow.id, amount_cents: invRow.amount_cents, currency: invRow.currency },
  }).then(({ error }: { error: unknown }) => { if (error) console.error('kickoff activity_events insert failed', error) })

  try {
    const { error } = await supabase.functions.invoke('send-transactional-email', {
      body: {
        templateName: 'invoice-paid-admin',
        recipientEmail: BREE_EMAIL,
        idempotencyKey: `invoice-paid-admin-${invRow.id}`,
        templateData: {
          clientName, projectName: project?.name ?? null,
          invoiceLabel: invRow.label, amountFormatted, adminUrl,
        },
      },
    })
    if (error) console.error('invoice-paid-admin send failed', error)
  } catch (e) {
    console.error('invoice-paid-admin send threw', e)
  }

  if (client?.contact_email) {
    try {
      const { error } = await supabase.functions.invoke('send-transactional-email', {
        body: {
          templateName: 'invoice-paid-client',
          recipientEmail: client.contact_email,
          idempotencyKey: `invoice-paid-client-${invRow.id}`,
          templateData: {
            recipientName: client.contact_name ?? null,
            projectName: project?.name ?? null,
            invoiceLabel: invRow.label, amountFormatted,
            fromName: 'CRE8 Visions',
          },
        },
      })
      if (error) console.error('invoice-paid-client send failed', error)
    } catch (e) {
      console.error('invoice-paid-client send threw', e)
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return new Response('Method not allowed', {
      status: 405,
      headers: corsHeaders,
    })
  }

  const webhookSecret = Deno.env.get('SURECART_WEBHOOK_SECRET')
  if (!webhookSecret) {
    console.error('SURECART_WEBHOOK_SECRET not configured')
    return new Response(JSON.stringify({ error: 'not_configured' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const rawBody = await req.text()
  const signature =
    req.headers.get('x-webhook-signature') ||
    req.headers.get('x-surecart-signature') ||
    req.headers.get('surecart-signature')
  const timestamp = req.headers.get('x-webhook-timestamp')

  const valid = await verifySignature(rawBody, signature, timestamp, webhookSecret)

  if (!valid) {
    console.warn('Invalid SureCart signature')
    return new Response(JSON.stringify({ error: 'invalid_signature' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  let event: any
  try {
    event = JSON.parse(rawBody)
  } catch {
    return new Response(JSON.stringify({ error: 'invalid_json' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const eventType: string = event?.type || event?.event || ''
  const isPaid =
    eventType === 'order.paid' ||
    eventType === 'checkout.completed' ||
    eventType === 'checkout.paid' ||
    eventType === 'invoice.paid'
  const isSubscriptionEvent = eventType.startsWith('subscription.')

  // Subscription lifecycle events: keep clients.subscription_status in sync.
  if (isSubscriptionEvent) {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )
    const sub = event?.data?.object || event?.data || event
    const subId: string = sub?.id || sub?.subscription_id || ''
    if (!subId) {
      return new Response(JSON.stringify({ ok: true, ignored: 'no_sub_id' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const status: string = sub?.status || (eventType.endsWith('.canceled') ? 'canceled' : 'active')
    const cancelAtPeriodEnd: boolean = !!sub?.cancel_at_period_end
    const canceledAtSec: number | null = sub?.canceled_at ?? null
    const cpEndSec: number | null = sub?.current_period_end_at ?? sub?.current_period_end ?? null
    const toIso = (s: number | null) =>
      s ? new Date((s > 1e12 ? s : s * 1000)).toISOString() : null
    const { error: upErr } = await supabase
      .from('clients')
      .update({
        subscription_status: status,
        subscription_cancel_at_period_end: cancelAtPeriodEnd,
        subscription_canceled_at: toIso(canceledAtSec),
        subscription_current_period_end: toIso(cpEndSec),
      })
      .eq('surecart_subscription_id', subId)
    if (upErr) console.error('Subscription sync error', upErr)
    return new Response(JSON.stringify({ ok: true, synced: subId, status }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  if (!isPaid) {
    return new Response(JSON.stringify({ ok: true, ignored: eventType }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Extract from payload (SureCart shape)
  const data = event?.data?.object || event?.data || event
  const orderId: string =
    data?.order?.id ||
    data?.order_id ||
    data?.id ||
    data?.checkout?.id ||
    ''
  const orderNumber: string | number =
    data?.number || data?.order_number || orderId

  // ---- project_invoices match (paid event) ----
  // SureCart fires order.paid / checkout.paid / invoice.paid; we look up the
  // project_invoices row by either checkout id, invoice id, or order id and
  // mark it paid. Idempotent on repeated events.
  try {
    const supabaseInv = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )
    const checkoutId: string =
      data?.checkout?.id || data?.checkout_id ||
      (eventType.startsWith('checkout.') ? data?.id : '') || ''
    const invoiceId: string =
      data?.invoice?.id || data?.invoice_id ||
      (eventType.startsWith('invoice.') ? data?.id : '') || ''
    const ors: string[] = []
    if (checkoutId) ors.push(`surecart_checkout_id.eq.${checkoutId}`)
    if (invoiceId) ors.push(`surecart_invoice_id.eq.${invoiceId}`)
    if (orderId) ors.push(`surecart_order_id.eq.${orderId}`)
    if (ors.length) {
      const { data: invRow } = await supabaseInv
        .from('project_invoices')
        .select('id, status, client_id, client_project_id, label, amount_cents, currency, trigger, proposal_id')
        .or(ors.join(','))
        .maybeSingle()
      if (invRow) {
        if (invRow.status !== 'paid') {
          await supabaseInv.from('project_invoices').update({
            status: 'paid',
            paid_at: new Date().toISOString(),
            surecart_order_id: orderId || null,
            surecart_checkout_id: checkoutId || undefined,
            surecart_invoice_id: invoiceId || undefined,
          }).eq('id', invRow.id)

          // Fires exactly once per invoice — this whole branch only runs the
          // update above when the row wasn't already 'paid', so a retried
          // webhook event never double-notifies or double-logs the kickoff.
          await notifyInvoicePaid(supabaseInv, invRow)

          // CRE-286 hook: the deposit (trigger = 'on_signature') is only ever
          // created by runPostSignatureAutomation once a proposal is signed,
          // so this invoice flipping to paid means both halves of "Won" are
          // true. Best-effort — never let a SureContact hiccup affect the
          // invoice itself, which is already durably marked paid above.
          if (invRow.trigger === 'on_signature' && invRow.proposal_id && invRow.client_project_id) {
            try {
              await markDealWonFromDepositPaid(supabaseInv, {
                proposalId: invRow.proposal_id,
                clientProjectId: invRow.client_project_id,
                amountCents: invRow.amount_cents,
              })
            } catch (e) {
              console.error('[surecart-webhook] deal-won sync failed:', e)
            }
          }
        }
        return new Response(JSON.stringify({ ok: true, project_invoice_paid: invRow.id }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
    }
  } catch (e) {
    console.error('project_invoices match error', e)
  }


  // Customer
  const customer = data?.customer || data?.checkout?.customer || {}
  const email: string =
    customer?.email || data?.email || data?.checkout?.email || ''
  const firstName: string =
    customer?.first_name || data?.first_name || data?.checkout?.first_name || ''
  const lastName: string =
    customer?.last_name || data?.last_name || data?.checkout?.last_name || ''
  const fullName = [firstName, lastName].filter(Boolean).join(' ').trim()

  // Subscription + customer IDs (SureCart shapes vary across event types)
  const customerId: string =
    customer?.id ||
    data?.customer_id ||
    data?.checkout?.customer?.id ||
    ''
  const subscriptionId: string =
    data?.subscription?.id ||
    data?.subscription_id ||
    firstSubscriptionFromOrder(data) ||
    ''

  // Product → tier (look at first line item)
  const lineItems =
    data?.line_items?.data ||
    data?.line_items ||
    data?.checkout?.line_items?.data ||
    []
  const firstItem = Array.isArray(lineItems) ? lineItems[0] : null
  const productId: string =
    firstItem?.price?.product?.id ||
    firstItem?.product?.id ||
    firstItem?.product ||
    ''
  const tier: 'launch' | 'growth' = PRODUCT_TIER_MAP[productId] || 'launch'

  // --- Web Development product: create/attach a web_development project, no invite/email ---
  if (productId === WEB_DEV_PRODUCT_ID) {
    if (!email) {
      console.error('Web Dev order missing email', { orderId })
      return new Response(JSON.stringify({ error: 'no_email' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // Idempotency: project already created for this order?
    if (orderId) {
      const { data: existingProj } = await supabase
        .from('client_projects')
        .select('id, client_id')
        .eq('source_order_id', orderId)
        .maybeSingle()
      if (existingProj) {
        return new Response(JSON.stringify({
          ok: true, web_dev: true, reused_project: true,
          client_id: existingProj.client_id, project_id: existingProj.id,
        }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
      }
    }

    // CRE-828: the Client Portal plugin provisions this purchase now -- client,
    // project and the 50-task Web Dev backlog. This switch says whether `/admin`
    // still does it as well. The idempotency check above runs first on purpose,
    // so an order provisioned here before the cutover keeps reporting its
    // project instead of answering "skipped".
    //
    // A read that fails leaves provisioning ON. Both systems creating a client
    // is visible in two places and recoverable; neither creating one is a
    // paying client with nothing, found later by the client.
    if (!(await webDevProvisioningEnabled(supabase))) {
      console.log('Web Dev: /admin provisioning is off, the plugin owns this order', { orderId })
      return new Response(JSON.stringify({
        ok: true, web_dev: true, skipped: 'provisioned_by_plugin',
      }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // Find client by clients.contact_email
    let clientId: string | null = null
    let reusedClient = false
    const { data: directClient } = await supabase
      .from('clients')
      .select('id, archived')
      .ilike('contact_email', email)
      .order('archived', { ascending: true })
      .limit(1)
      .maybeSingle()
    if (directClient) {
      clientId = directClient.id
      reusedClient = true
    } else {
      // Try client_contacts.email
      const { data: contactRow } = await supabase
        .from('client_contacts')
        .select('client_id')
        .ilike('email', email)
        .limit(1)
        .maybeSingle()
      if (contactRow?.client_id) {
        clientId = contactRow.client_id
        reusedClient = true
      }
    }

    // Create client if no match
    if (!clientId) {
      const companyName: string =
        customer?.company || data?.company || data?.checkout?.company || ''
      const phone: string =
        customer?.phone || data?.phone || data?.checkout?.phone || ''
      const { data: newClient, error: newClientErr } = await supabase
        .from('clients')
        .insert({
          business_name: companyName || null,
          contact_name: fullName || null,
          contact_email: email,
          contact_phone: phone || null,
          tier: 'launch',
          pipeline_stage: 'intake_submitted',
          surecart_order_id: orderId || null,
          surecart_customer_id: customerId || null,
        })
        .select('id')
        .single()
      if (newClientErr || !newClient) {
        console.error('Web Dev: failed to create client', newClientErr)
        return new Response(JSON.stringify({ error: 'client_insert_failed' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
      clientId = newClient.id
    }

    // Determine project name
    const displayName = fullName || (directClient ? '' : '') || 'Client'
    // Pull business_name for naming if we reused a client
    let nameLabel = fullName
    if (reusedClient) {
      const { data: c } = await supabase
        .from('clients')
        .select('contact_name, business_name')
        .eq('id', clientId)
        .maybeSingle()
      nameLabel = c?.contact_name || c?.business_name || fullName || 'Client'
    }
    const projectName = `Web Development - ${nameLabel || displayName}`

    const { data: newProject, error: projErr } = await supabase
      .from('client_projects')
      .insert({
        client_id: clientId,
        type: 'web_development',
        name: projectName,
        status: 'active',
        notes: `Auto-created from SureCart order #${orderNumber}`,
        source_order_id: orderId || null,
      })
      .select('id')
      .single()
    if (projErr || !newProject) {
      console.error('Web Dev: failed to create project', projErr)
      return new Response(JSON.stringify({ error: 'project_insert_failed' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Seed full Web Dev task backlog (7 epics, 50 tasks). Non-fatal on error.
    try {
      const seed = await seedWebDevTasks(supabase, newProject.id)
      console.log('Web Dev: seed result', seed)
    } catch (e) {
      console.error('Web Dev: seedWebDevTasks failed', e)
    }

    return new Response(JSON.stringify({
      ok: true, web_dev: true,
      client_id: clientId, project_id: newProject.id, reused_client: reusedClient,
    }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }


  if (!email) {
    console.error('No email on SureCart payload', { orderId })
    return new Response(JSON.stringify({ error: 'no_email' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  // CRE-822, G6: the invite envelope reads and writes through whichever
  // source this install answers from -- the plugin once CP-6 has imported
  // it, `/admin`'s `onboarding_invites` table until then.
  const inviteSource = onboardingInviteSource(supabase as never)

  // Idempotency: has this order already minted one.
  const existing = await inviteSource.findBySourceOrderRef(orderId)

  let token: string | null
  let inviteId: string

  if (existing) {
    token = existing.token
    inviteId = existing.id
    console.log('Reusing existing invite for order', orderId)
    // Backfill subscription IDs in case they were missing on the first
    // event. Only possible on the admin-tables bridge -- the plugin has no
    // route to PATCH an invite's provider refs after creation, see
    // _shared/onboarding-invite-source.ts's header. Not a blocker: the refs
    // are also set at creation time below for the common, non-replayed case.
    if (inviteSource.kind === 'admin-tables' && (subscriptionId || customerId)) {
      await supabase
        .from('onboarding_invites')
        .update({
          surecart_subscription_id: subscriptionId || null,
          surecart_customer_id: customerId || null,
        })
        .eq('id', inviteId)
    }
  } else {
    const created = await inviteSource.create({
      contactName: fullName || null,
      contactEmail: email,
      tier,
      sourceOrderRef: orderId,
      providerCustomerRef: customerId || null,
      providerSubscriptionRef: subscriptionId || null,
      note: `Auto-created from SureCart order #${orderNumber}`,
      expiresInDays: 30,
    }).catch((e) => {
      console.error('Failed to create invite', e)
      return null
    })
    if (!created) {
      return new Response(JSON.stringify({ error: 'insert_failed' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
    token = created.token
    inviteId = created.id
  }

  // If a client already exists for this email (re-purchase, manual creation,
  // or the trigger ran from a previous onboarding), copy the subscription IDs
  // onto it so the cancel button works.
  if (subscriptionId) {
    await supabase
      .from('clients')
      .update({
        surecart_subscription_id: subscriptionId,
        surecart_customer_id: customerId || null,
        surecart_order_id: orderId || null,
        subscription_status: 'active',
        subscription_canceled_at: null,
        subscription_cancel_at_period_end: false,
      })
      .eq('contact_email', email)
      .is('surecart_subscription_id', null)
  }

  if (!token) {
    // A replayed event found an existing invite whose token this install's
    // list/lookup read cannot carry -- the plugin path, see
    // _shared/onboarding-invite-source.ts's header. `revealLink` is the
    // dedicated route for recovering it by id, so a replay still resends the
    // original link instead of going quiet.
    const revealed = await inviteSource.revealLink(inviteId).catch((e) => {
      console.error('Failed to reveal invite link for replay', orderId, e)
      return null
    })
    token = revealed?.token ?? null
  }

  if (!token) {
    console.log('No token available to (re-)send for order', orderId)
    return new Response(
      JSON.stringify({ ok: true, invite_id: inviteId }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    )
  }

  const inviteUrl = `${SITE_URL}/onboarding?invite=${token}`

  // Send the branded email (idempotency key keyed on order + template)
  try {
    const { error: emailErr } = await supabase.functions.invoke(
      'send-transactional-email',
      {
        body: {
          templateName: 'onboarding-invite',
          recipientEmail: email,
          idempotencyKey: `onboarding-invite-${orderId}`,
          templateData: {
            name: firstName || fullName || null,
            tier,
            inviteUrl,
          },
        },
      }
    )
    if (emailErr) console.error('Email send error', emailErr)
  } catch (e) {
    console.error('Email invoke threw', e)
  }

  return new Response(
    JSON.stringify({ ok: true, invite_id: inviteId, invite_url: inviteUrl }),
    {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  )
})
