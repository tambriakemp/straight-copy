// Connect, check and disconnect one account. Admin only.
//
// Instagram, Threads and Facebook: a token from the Meta app is pasted in
// once. YouTube and TikTok: the browser goes to sign in and comes back with a
// code. Either way the token ends up in ar_tokens, which has no admin policy:
// the browser can hand one over and can never read one back.
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { resolveCaller } from "../_shared/webhook-auth.ts";
import { PLATFORMS, type Platform } from "../_shared/replies/flow.ts";
import type { Tokens, Who } from "../_shared/replies/http.ts";
import * as meta from "../_shared/replies/meta.ts";
import * as threads from "../_shared/replies/threads.ts";
import * as tiktok from "../_shared/replies/tiktok.ts";
import { saveTokens, secret, tokenFor } from "../_shared/replies/tokens.ts";
import * as youtube from "../_shared/replies/youtube.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
// Failures come back as 200 with `error`: functions.invoke hides the body of
// anything else, and the platform's wording is what the admin needs to see.
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

interface Body {
  action?: "connect" | "oauth_url" | "oauth_finish" | "check" | "disconnect";
  account_id?: string; token?: string; choice?: string; code?: string; redirect_uri?: string;
}
interface Row { id: string; platform: Platform; external_id: string | null }

/** The two keys a platform's app gives out, or a sentence saying to add them. */
async function appKeys(platform: string): Promise<[string, string]> {
  const names = platform === "facebook" ? ["meta_app_id", "meta_app_secret"]
    : [`${platform}_client_id`, `${platform}_client_secret`];
  const [id, key] = await Promise.all(names.map((n) => secret(db, n)));
  if (!id || !key) throw new Error("Add the app's ID and secret in App setup first.");
  return [id, key];
}

async function save(a: Row, who: Who, tokens: Tokens) {
  const { data: taken } = await db.from("ar_accounts").select("ar_businesses(name)")
    .eq("platform", a.platform).eq("external_id", who.id).neq("id", a.id).maybeSingle();
  if (taken) {
    const other = (taken as unknown as { ar_businesses: { name: string } }).ar_businesses.name;
    throw new Error(`${who.username ?? "That account"} is already connected to ${other}.`);
  }
  if (a.platform === "instagram" || a.platform === "facebook") {
    await meta.subscribe(a.platform, tokens.access_token, who.id);
  }
  await saveTokens(db, a.id, tokens);
  const { error } = await db.from("ar_accounts").update({
    external_id: who.id, username: who.username, last_error: null, last_polled_at: null,
    // Only the kind that can lapse is worth showing a date for.
    token_expires_at: a.platform === "threads" ? new Date(Date.now() + 60 * 86_400_000).toISOString() : null,
  }).eq("id", a.id);
  if (error) throw new Error(error.message);
  return json({ ok: true, username: who.username });
}

async function connect(a: Row, body: Body) {
  const token = body.token?.trim();
  if (!token) throw new Error("Paste the access token first.");
  if (a.platform === "threads") return save(a, await threads.who(token), { access_token: token, expires_in: 60 * 86_400 });
  if (a.platform !== "instagram" && a.platform !== "facebook") throw new Error(`${PLATFORMS[a.platform].label} connects by signing in.`);

  const found = a.platform === "instagram" ? await meta.instagramAccounts(token)
    : await meta.facebookPages(token, ...(await appKeys("facebook")));
  if (!found.length) {
    throw new Error(`That token doesn't cover any ${a.platform === "instagram" ? "Instagram accounts" : "Facebook Pages"}.`);
  }
  // Never guessed when there are several: the wrong one would answer as
  // another business.
  const one = found.length === 1 ? found[0] : found.find((x) => x.id === body.choice);
  if (!one) return json({ choices: found.map(({ id, name }) => ({ id, name })) });
  return save(a, { id: one.id, username: one.name }, { access_token: one.access_token });
}

async function finish(a: Row, body: Body) {
  const keys = await appKeys(a.platform);
  if (!body.code || !body.redirect_uri) throw new Error("The sign-in didn't finish. Try again.");
  if (a.platform === "youtube") {
    const t = await youtube.exchange(...keys, body.code, body.redirect_uri);
    return save(a, await youtube.who(t.access_token), t);
  }
  const t = await tiktok.exchange(...keys, body.code, body.redirect_uri);
  return save(a, await tiktok.who(t.access_token, t.open_id), t);
}

async function disconnect(a: Row) {
  // Ours goes whatever the platform says, so "disconnected" is always true.
  let note: string | null = null;
  if (a.external_id && (a.platform === "instagram" || a.platform === "facebook")) {
    try { await meta.unsubscribe(await tokenFor(db, a), a.external_id); }
    catch (e) { note = e instanceof Error ? e.message : String(e); }
  }
  const { error } = await db.from("ar_tokens").delete().eq("account_id", a.id);
  if (error) throw new Error(error.message);
  await db.from("ar_accounts").update({
    external_id: null, username: null, token_expires_at: null, last_error: null, enabled: false,
    poll_from: null, last_polled_at: null, last_event_at: null,
  }).eq("id", a.id);
  return json({ ok: true, note });
}

async function check(a: Row) {
  const token = await tokenFor(db, a);
  const who = a.platform === "threads" ? await threads.who(token)
    : a.platform === "youtube" ? await youtube.who(token)
    : a.platform === "tiktok" ? await tiktok.who(token, a.external_id!)
    : await meta.who(a.platform, token, a.external_id!);
  await db.from("ar_accounts").update({ last_error: null, username: who.username }).eq("id", a.id);
  return json({ ok: true, username: who.username });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if ((await resolveCaller(req)).kind !== "admin") return json({ error: "Unauthorized" }, 401);

  const body = await req.json().catch(() => ({})) as Body;
  const { data } = await db.from("ar_accounts").select("id, platform, external_id")
    .eq("id", body.account_id ?? "").maybeSingle();
  if (!data) return json({ error: "No such account" }, 404);
  const a = data as Row;

  try {
    switch (body.action) {
      case "connect": return await connect(a, body);
      case "oauth_finish": return await finish(a, body);
      case "disconnect": return await disconnect(a);
      case "check": return await check(a);
      case "oauth_url": {
        if (a.platform !== "youtube" && a.platform !== "tiktok") throw new Error("This one connects with a token.");
        const [id] = await appKeys(a.platform);
        const state = crypto.randomUUID();
        const api = a.platform === "youtube" ? youtube : tiktok;
        return json({ url: api.authUrl(id, body.redirect_uri ?? "", state), state });
      }
      default: return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (body.action === "check") await db.from("ar_accounts").update({ last_error: message }).eq("id", a.id);
    return json({ error: message });
  }
});
