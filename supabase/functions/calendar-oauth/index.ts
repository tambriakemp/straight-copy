// Exchanging an OAuth code for calendar tokens — Zoho and Outlook.
//
// This has to be a function and cannot be the browser, for one reason:
// the exchange needs the client SECRET, and anything the browser can read
// is a secret no longer. The same goes for the tokens that come back —
// they are written to oauth_tokens, which has no admin RLS policy at
// all, so a compromised admin session cannot read them out again.
//
// The state check is the other half of that. The browser wrote a one-time
// value onto the connection row before it left for the provider; a
// callback arriving with any other value, or with one more than ten
// minutes old, is rejected without touching a token. Without it, anyone
// who can reach this endpoint can hand us a code of their own and bind
// Bree's admin to their calendar.

import { createClient } from "npm:@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function serviceClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

// Not only calendars. The exchange, the state check and the disconnect
// are the same for any OAuth provider this admin holds, and OneDrive is
// the same Microsoft app registration as Outlook with a different scope.
type Provider = "zoho_calendar" | "microsoft_calendar" | "microsoft_onedrive";

const ZOHO_HOSTS: Record<string, string> = {
  com: "accounts.zoho.com",
  eu: "accounts.zoho.eu",
  in: "accounts.zoho.in",
  "com.au": "accounts.zoho.com.au",
  jp: "accounts.zoho.jp",
  ca: "accounts.zohocloud.ca",
};

function tokenUrl(provider: Provider, region: string): string {
  if (provider === "zoho_calendar") {
    return `https://${ZOHO_HOSTS[region] ?? ZOHO_HOSTS.com}/oauth/v2/token`;
  }
  return "https://login.microsoftonline.com/common/oauth2/v2.0/token";
}

interface TokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

/** The signed-in account, only so the card can name what it connected. */
async function whoAmI(provider: Provider, accessToken: string): Promise<string | null> {
  try {
    if (provider !== "zoho_calendar") {
      const r = await fetch("https://graph.microsoft.com/v1.0/me", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!r.ok) return null;
      const me = await r.json() as { mail?: string; userPrincipalName?: string };
      return me.mail ?? me.userPrincipalName ?? null;
    }
    // Zoho does not expose a profile endpoint on the calendar scopes, and
    // asking for one purely to print an address would mean a broader
    // consent screen than the feature needs. The card falls back to the
    // provider name.
    return null;
  } catch {
    return null;
  }
}

async function secret(db: ReturnType<typeof serviceClient>, key: string): Promise<string | null> {
  const { data } = await db.from("app_secrets").select("value").eq("key", key).maybeSingle();
  return (data as { value?: string } | null)?.value ?? null;
}

async function fail(
  db: ReturnType<typeof serviceClient>, provider: string, message: string, status = 400,
) {
  await db.from("oauth_connections").update({
    status: "error",
    last_error: message,
    oauth_state: null,
    oauth_state_expires_at: null,
    updated_at: new Date().toISOString(),
  }).eq("provider", provider);
  return json({ error: message }, status);
}

/** The admin behind this request, or a Response saying why not.
 *
 * Only the disconnect path needs this. The exchange authenticates with
 * the one-time state instead, and has to: the provider sends the browser
 * back to us on a plain redirect, and no session header survives that.
 */
async function requireAdmin(
  req: Request, db: ReturnType<typeof serviceClient>,
): Promise<{ userId: string } | Response> {
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
  const token = auth.slice(7).trim();

  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } },
  );
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data?.user) return json({ error: "Unauthorized" }, 401);

  const { data: admin } = await db.from("admin_users")
    .select("id").eq("user_id", data.user.id).maybeSingle();
  if (!admin) return json({ error: "Forbidden" }, 403);
  return { userId: data.user.id };
}

/** Ask the provider to invalidate the refresh token.
 *
 * Best effort on purpose. If the provider refuses or cannot be reached we
 * still delete our own copy and report what happened, because a token we
 * no longer hold cannot be used from here — whereas keeping the row so a
 * revoke can be retried later is the exact bug this path exists to fix.
 */
async function revokeAt(
  provider: Provider, region: string, refreshToken: string,
): Promise<string | null> {
  try {
    if (provider === "zoho_calendar") {
      const host = ZOHO_HOSTS[region] ?? ZOHO_HOSTS.com;
      const res = await fetch(
        `https://${host}/oauth/v2/token/revoke?token=${encodeURIComponent(refreshToken)}`,
        { method: "POST" },
      );
      return res.ok ? null : `Zoho would not revoke the token (HTTP ${res.status}).`;
    }
    // The Microsoft v2 platform has no per-token revoke endpoint —
    // consent is withdrawn from the account's own "app permissions" list.
    // Deleting our copy is everything this side can do, so say so rather
    // than reporting a revoke that did not happen.
    return "Outlook access is withdrawn from your Microsoft account's app list; "
      + "this removed the app's stored token.";
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const db = serviceClient();

  let body: {
    provider?: string; code?: string; state?: string;
    redirect_uri?: string; region?: string; action?: string; scopes?: string[];
  };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Body must be JSON" }, 400);
  }

  const provider = body.provider === "zoho_calendar" || body.provider === "microsoft_calendar"
    || body.provider === "microsoft_onedrive" ? body.provider : null;
  if (!provider) return json({ error: "Unknown provider" }, 400);

  // --- disconnect
  //
  // This exists because the browser CANNOT do it. oauth_tokens has no
  // admin RLS policy, which is the whole point of that table, so a
  // disconnect done client-side could clear the connection row and leave
  // a live refresh token to Bree's calendar sitting in the database
  // forever. "Disconnected" has to mean the token is gone.
  if (body.action === "disconnect") {
    const who = await requireAdmin(req, db);
    if (who instanceof Response) return who;

    const { data: tokRaw } = await db.from("oauth_tokens")
      .select("refresh_token").eq("provider", provider).maybeSingle();
    const refresh = (tokRaw as { refresh_token?: string | null } | null)?.refresh_token ?? null;

    const revokeNote = refresh
      ? await revokeAt(provider, body.region ?? "com", refresh)
      : null;

    const { error: delErr } = await db.from("oauth_tokens").delete().eq("provider", provider);
    if (delErr) return json({ error: `Could not remove the stored token: ${delErr.message}` }, 500);

    const { error: upErr } = await db.from("oauth_connections").update({
      status: "disconnected",
      account_email: null,
      scopes: [],
      oauth_state: null,
      oauth_state_expires_at: null,
      connected_at: null,
      last_error: null,
      updated_at: new Date().toISOString(),
    }).eq("provider", provider);
    if (upErr) return json({ error: upErr.message }, 500);

    return json({ ok: true, provider, revoked: refresh !== null, note: revokeNote });
  }

  if (!body.code) return fail(db, provider, "The provider sent no authorisation code.");
  if (!body.redirect_uri) return json({ error: "No redirect_uri" }, 400);

  // --- state, before anything else happens
  const { data: rowRaw } = await db.from("oauth_connections")
    .select("oauth_state, oauth_state_expires_at")
    .eq("provider", provider).maybeSingle();
  const row = rowRaw as { oauth_state?: string | null; oauth_state_expires_at?: string | null } | null;

  if (!row?.oauth_state || !body.state || row.oauth_state !== body.state) {
    return fail(db, provider,
      "That sign-in did not match the one this app started. Try connecting again.", 400);
  }
  if (row.oauth_state_expires_at && new Date(row.oauth_state_expires_at) < new Date()) {
    return fail(db, provider, "The sign-in took too long and expired. Try connecting again.", 400);
  }

  const clientId = await secret(db, `${provider}_client_id`);
  const clientSecret = await secret(db, `${provider}_client_secret`);
  if (!clientId || !clientSecret) {
    return fail(db, provider, "The client ID or secret is not set in Settings → Connections.");
  }

  // --- the exchange
  const form = new URLSearchParams({
    grant_type: "authorization_code",
    code: body.code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: body.redirect_uri,
  });

  let tok: TokenResponse;
  try {
    const res = await fetch(tokenUrl(provider, body.region ?? "com"), {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    tok = await res.json() as TokenResponse;
  } catch (e) {
    return fail(db, provider, `Could not reach ${provider}: ${e instanceof Error ? e.message : e}`, 502);
  }

  if (tok.error || !tok.access_token) {
    // The provider's own words, which are usually the useful ones —
    // "invalid_client" against the wrong Zoho data centre, for instance.
    return fail(db, provider, tok.error_description ?? tok.error ?? "No access token returned.");
  }
  if (!tok.refresh_token) {
    // Worth failing loudly rather than storing: without it the connection
    // works for exactly one hour and then stops, which is the hardest
    // kind of broken to diagnose later.
    return fail(db, provider,
      "The provider returned no refresh token, so the connection would stop working within the hour. "
      + "Check that the app is registered for offline access and try again.");
  }

  const expiresAt = tok.expires_in
    ? new Date(Date.now() + tok.expires_in * 1000).toISOString()
    : null;

  const { error: tokErr } = await db.from("oauth_tokens").upsert({
    provider,
    access_token: tok.access_token,
    refresh_token: tok.refresh_token,
    expires_at: expiresAt,
    updated_at: new Date().toISOString(),
  });
  if (tokErr) return fail(db, provider, `Could not store the token: ${tokErr.message}`, 500);

  const email = await whoAmI(provider, tok.access_token);

  // `scopes` is what the browser asked consent for, passed through rather
  // than restated here. Zoho does not echo the granted scopes on a
  // calendar token, so the alternative was a second copy of the scope
  // list in this file that nothing would catch drifting out of step with
  // the one that actually builds the consent URL.
  const { error: upErr } = await db.from("oauth_connections").update({
    status: "connected",
    account_email: email,
    scopes: Array.isArray(body.scopes) ? body.scopes : [],
    // Persisted because the SYNC needs it and runs server-side. The
    // browser has always known the Zoho data centre — it builds the
    // consent URL with it — but kept it in localStorage, where nothing
    // on the server can see it. An event fetch against the wrong data
    // centre fails with an authentication error that reads like a bad
    // token, so this is the sort of thing to write down once.
    region: body.region ?? "com",
    connected_at: new Date().toISOString(),
    oauth_state: null,
    oauth_state_expires_at: null,
    last_error: null,
    updated_at: new Date().toISOString(),
  }).eq("provider", provider);
  if (upErr) return json({ error: upErr.message }, 500);

  return json({ ok: true, provider, account_email: email });
});
