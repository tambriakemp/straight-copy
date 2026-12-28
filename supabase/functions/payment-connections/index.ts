// Settings → Connections → Payments.
//
// Connects Stripe and SureCart and copies the payments each has taken into
// payment_transactions, which is what the Money page and Today's money
// cards read alongside project_invoices.
//
// Actions (all admin-only; a cron or another function may also call `sync`):
//   status      what is connected, and how many payments each has brought in
//   connect     { provider, key? }  check the key, store it, run a first sync
//   sync        { provider? }       pull payments again (all connected when omitted)
//   disconnect  { provider }        forget the key and that provider's payments
//
// Keys live in payment_credentials, which only the service role can read: a
// key is written from the browser once and never sent back to it.
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { resolveCaller } from "../_shared/webhook-auth.ts";
import {
  normalizeStripeCharge, normalizeSurecartCharge, type PaymentRow,
} from "../_shared/payments/normalize.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type Provider = "stripe" | "surecart";
const PROVIDERS: Provider[] = ["stripe", "surecart"];
const isProvider = (v: unknown): v is Provider => v === "stripe" || v === "surecart";

const STRIPE_API = "https://api.stripe.com/v1";
const SURECART_API = "https://api.surecart.com/v1";
const MAX_PAGES = 60;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function serviceClient() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}
type Sb = ReturnType<typeof serviceClient>;

type Obj = Record<string, unknown>;

/** The provider's own words for a failure, never the key. */
class ProviderError extends Error {
  constructor(public provider: Provider, public status: number, message: string) {
    super(message);
  }
}

async function providerGet(provider: Provider, key: string, path: string): Promise<Obj> {
  const base = provider === "stripe" ? STRIPE_API : SURECART_API;
  const r = await fetch(`${base}${path}`, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
  });
  const text = await r.text();
  let body: Obj = {};
  try { body = text ? JSON.parse(text) : {}; } catch { body = {}; }
  if (!r.ok) {
    const err = body.error as Obj | string | undefined;
    const msg = (typeof err === "object" && err ? String(err.message ?? "") : "")
      || (typeof err === "string" ? err : "")
      || String(body.message ?? "")
      || `request failed`;
    const name = provider === "stripe" ? "Stripe" : "SureCart";
    throw new ProviderError(provider, r.status, `${name} said (${r.status}): ${msg}`);
  }
  return body;
}

async function keyFor(sb: Sb, provider: Provider): Promise<string | null> {
  const { data } = await sb.from("payment_credentials").select("secret").eq("provider", provider).maybeSingle();
  if (data?.secret) return data.secret as string;
  if (provider === "surecart") return Deno.env.get("SURECART_API_TOKEN") ?? null;
  return null;
}

/** Proves the key works and names the account it belongs to. */
async function verify(provider: Provider, key: string): Promise<{ label: string; liveMode: boolean | null }> {
  if (provider === "stripe") {
    const liveMode = key.includes("_live_") ? true : key.includes("_test_") ? false : null;
    // The key has to be able to read charges, because that is the only
    // thing it is for. A key that names the account but cannot list a
    // payment would connect and then bring nothing in.
    await providerGet("stripe", key, "/charges?limit=1");
    let label = "Stripe account";
    try {
      const acct = await providerGet("stripe", key, "/account");
      const dash = ((acct.settings as Obj | undefined)?.dashboard as Obj | undefined)?.display_name;
      const biz = (acct.business_profile as Obj | undefined)?.name;
      label = String(dash || biz || acct.email || label);
    } catch { /* a restricted key need not be able to read the account */ }
    return { label, liveMode };
  }
  await providerGet("surecart", key, "/charges?limit=1");
  let label = "SureCart store";
  try {
    const acct = await providerGet("surecart", key, "/account");
    label = String(acct.name || label);
  } catch { /* the name is a nicety */ }
  return { label, liveMode: null };
}

async function fetchStripe(key: string, since: number | null): Promise<PaymentRow[]> {
  const rows: PaymentRow[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const qs = new URLSearchParams({ limit: "100" });
    if (after) qs.set("starting_after", after);
    if (since) qs.set("created[gte]", String(since));
    const body = await providerGet("stripe", key, `/charges?${qs}`);
    const data = Array.isArray(body.data) ? (body.data as Obj[]) : [];
    for (const c of data) {
      const row = normalizeStripeCharge(c);
      if (row) rows.push(row);
    }
    if (!body.has_more || !data.length) break;
    after = String(data[data.length - 1].id);
  }
  return rows;
}

async function fetchSurecart(key: string): Promise<PaymentRow[]> {
  const rows: PaymentRow[] = [];
  let expand = "&expand[]=customer";
  for (let page = 1; page <= MAX_PAGES; page++) {
    let body: Obj;
    try {
      body = await providerGet("surecart", key, `/charges?limit=100&page=${page}${expand}`);
    } catch (e) {
      // The customer's name and email are worth having and not worth
      // failing the whole sync over.
      if (expand && e instanceof ProviderError && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 403) {
        expand = "";
        body = await providerGet("surecart", key, `/charges?limit=100&page=${page}`);
      } else throw e;
    }
    const data = Array.isArray(body.data) ? (body.data as Obj[]) : [];
    for (const c of data) {
      const row = normalizeSurecartCharge(c);
      if (row) rows.push(row);
    }
    if (data.length < 100) break;
  }
  return rows;
}

async function clientMatcher(sb: Sb) {
  const byRef = new Map<string, string>();
  const byEmail = new Map<string, string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("clients")
      .select("id, contact_email, stripe_customer_id, surecart_customer_id")
      .order("id").range(from, from + 999);
    if (error) throw error;
    for (const c of data ?? []) {
      if (c.stripe_customer_id) byRef.set(`stripe:${c.stripe_customer_id}`, c.id);
      if (c.surecart_customer_id) byRef.set(`surecart:${c.surecart_customer_id}`, c.id);
      const email = (c.contact_email ?? "").trim().toLowerCase();
      if (email && !byEmail.has(email)) byEmail.set(email, c.id);
    }
    if ((data ?? []).length < 1000) break;
  }
  return (row: PaymentRow): string | null =>
    (row.customer_ref && byRef.get(`${row.provider}:${row.customer_ref}`))
    || (row.customer_email && byEmail.get(row.customer_email))
    || null;
}

async function syncOne(sb: Sb, provider: Provider): Promise<{ provider: Provider; count: number }> {
  const key = await keyFor(sb, provider);
  if (!key) throw new Error(`${provider} has no key saved`);
  const now = new Date().toISOString();
  try {
    const { data: conn } = await sb.from("payment_connections")
      .select("last_sync_at").eq("provider", provider).maybeSingle();
    // Stripe can be asked for "since"; go back 90 days past the last sync
    // so a refund against an older charge still lands. SureCart has no
    // date filter on charges, so it is read whole each time.
    const since = provider === "stripe" && conn?.last_sync_at
      ? Math.floor(new Date(conn.last_sync_at).getTime() / 1000) - 90 * 86_400
      : null;
    const rows = provider === "stripe" ? await fetchStripe(key, since) : await fetchSurecart(key);
    const match = await clientMatcher(sb);
    const payload = rows.map((r) => ({ ...r, client_id: match(r), updated_at: now }));
    for (let i = 0; i < payload.length; i += 500) {
      const { error } = await sb.from("payment_transactions")
        .upsert(payload.slice(i, i + 500), { onConflict: "provider,external_id" });
      if (error) throw error;
    }
    await sb.from("payment_connections").update({
      status: "connected", last_sync_at: now, last_error: null, updated_at: now,
    }).eq("provider", provider);
    return { provider, count: rows.length };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Sync failed";
    await sb.from("payment_connections").update({
      status: "error", last_error: message, updated_at: now,
    }).eq("provider", provider);
    throw e;
  }
}

async function statusBody(sb: Sb) {
  const { data: rows, error } = await sb.from("payment_connections")
    .select("provider, status, account_label, live_mode, connected_at, last_sync_at, last_error");
  if (error) throw error;
  const counts: Record<string, number> = {};
  for (const p of PROVIDERS) {
    const { count } = await sb.from("payment_transactions")
      .select("id", { count: "exact", head: true }).eq("provider", p);
    counts[p] = count ?? 0;
  }
  return {
    connections: PROVIDERS.map((p) => ({
      ...(rows ?? []).find((r) => r.provider === p) ?? { provider: p, status: "disconnected" },
      payment_count: counts[p],
    })),
    // SureCart already has a key saved for sending invoices; connecting
    // can reuse it rather than asking for it a second time.
    surecart_key_on_file: !!Deno.env.get("SURECART_API_TOKEN"),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const caller = await resolveCaller(req);
  if (caller.kind === "unauthorized") return json({ error: "Unauthorized" }, 401);

  let body: Obj;
  try { body = await req.json(); } catch { return json({ error: "Body must be JSON" }, 400); }
  const action = body.action;
  const sb = serviceClient();

  try {
    if (action === "status") return json(await statusBody(sb));

    if (action === "connect") {
      if (!isProvider(body.provider)) return json({ error: "provider must be stripe or surecart" }, 400);
      const provider = body.provider;
      const supplied = typeof body.key === "string" ? body.key.trim() : "";
      if (supplied && (supplied.length < 10 || supplied.length > 400 || /\s/.test(supplied))) {
        return json({ error: "That does not look like an API key" }, 400);
      }
      if (provider === "stripe") {
        if (!supplied) return json({ error: "Paste a Stripe key" }, 400);
        if (!/^(sk|rk)_(live|test)_[A-Za-z0-9]+$/.test(supplied)) {
          return json({ error: "A Stripe key starts with rk_live_ or sk_live_" }, 400);
        }
      }
      const key = supplied || (await keyFor(sb, provider));
      if (!key) return json({ error: "Paste a SureCart API token" }, 400);

      let info: { label: string; liveMode: boolean | null };
      try { info = await verify(provider, key); }
      catch (e) {
        return json({ error: e instanceof Error ? e.message : "The key was rejected" }, 400);
      }

      const now = new Date().toISOString();
      const { error: connErr } = await sb.from("payment_connections").upsert({
        provider, status: "connected", account_label: info.label, live_mode: info.liveMode,
        connected_at: now, last_sync_at: null, last_error: null, updated_at: now,
      }, { onConflict: "provider" });
      if (connErr) throw connErr;
      if (supplied) {
        const { error } = await sb.from("payment_credentials")
          .upsert({ provider, secret: supplied, updated_at: now }, { onConflict: "provider" });
        if (error) throw error;
      }
      const synced = await syncOne(sb, provider);
      return json({ ok: true, synced: [synced], ...(await statusBody(sb)) });
    }

    if (action === "sync") {
      if (body.provider != null && !isProvider(body.provider)) {
        return json({ error: "provider must be stripe or surecart" }, 400);
      }
      const { data: rows } = await sb.from("payment_connections").select("provider, status");
      const live = (rows ?? []).filter((r) => r.status !== "disconnected").map((r) => r.provider as Provider);
      const targets = body.provider ? [body.provider as Provider] : live;
      const synced: { provider: Provider; count: number }[] = [];
      const errors: { provider: Provider; error: string }[] = [];
      for (const p of targets) {
        if (!live.includes(p)) { errors.push({ provider: p, error: "Not connected" }); continue; }
        try { synced.push(await syncOne(sb, p)); }
        catch (e) { errors.push({ provider: p, error: e instanceof Error ? e.message : "Sync failed" }); }
      }
      return json({ ok: errors.length === 0, synced, errors, ...(await statusBody(sb)) });
    }

    if (action === "disconnect") {
      if (!isProvider(body.provider)) return json({ error: "provider must be stripe or surecart" }, 400);
      const provider = body.provider;
      const now = new Date().toISOString();
      await sb.from("payment_credentials").delete().eq("provider", provider);
      // The payments go too. Leaving them would keep them in every total
      // with nothing left that could correct a refund.
      await sb.from("payment_transactions").delete().eq("provider", provider);
      const { error } = await sb.from("payment_connections").update({
        status: "disconnected", account_label: null, live_mode: null, connected_at: null,
        last_sync_at: null, last_error: null, updated_at: now,
      }).eq("provider", provider);
      if (error) throw error;
      return json({ ok: true, ...(await statusBody(sb)) });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    const message = e instanceof Error ? e.message : (e as { message?: string })?.message ?? "Request failed";
    console.error("payment-connections failed:", message);
    return json({ error: message }, e instanceof ProviderError ? 502 : 500);
  }
});
