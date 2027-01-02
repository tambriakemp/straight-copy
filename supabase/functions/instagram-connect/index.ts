// Connect, check and disconnect an Instagram account. Admin only.
//
// The token is pasted in once and written to ig_tokens, which has no admin
// policy: the browser can hand one over and can never read one back.
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { resolveCaller } from "../_shared/webhook-auth.ts";
import { me, subscribe, unsubscribe } from "../_shared/instagram/graph.ts";
import { tokenFor } from "../_shared/instagram/tokens.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
// Failures come back as 200 with `error`: functions.invoke hides the body of
// anything else, and Instagram's wording is what the admin needs to see.
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if ((await resolveCaller(req)).kind !== "admin") return json({ error: "Unauthorized" }, 401);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const body = await req.json().catch(() => ({})) as { action?: string; business_id?: string; token?: string };
  const id = body.business_id;
  if (!id) return json({ error: "No business chosen" }, 400);

  try {
    if (body.action === "connect") {
      const token = body.token?.trim();
      if (!token) return json({ error: "Paste the access token first." });
      const who = await me(token);
      if (!who.user_id) return json({ error: "Instagram did not say which account this token is for." });

      const { data: taken } = await db.from("ig_businesses").select("name")
        .eq("ig_user_id", who.user_id).neq("id", id).maybeSingle();
      if (taken) {
        return json({ error: `@${who.username} is already connected to ${(taken as { name: string }).name}.` });
      }
      await subscribe(token);

      const now = Date.now();
      const { error: tokenError } = await db.from("ig_tokens")
        .upsert({ business_id: id, access_token: token, refreshed_at: new Date(now).toISOString() });
      if (tokenError) throw new Error(tokenError.message);
      const { error } = await db.from("ig_businesses").update({
        ig_user_id: who.user_id, username: who.username ?? null,
        token_expires_at: new Date(now + 60 * 86_400_000).toISOString(), last_error: null,
      }).eq("id", id);
      if (error) throw new Error(error.message);
      return json({ ok: true, username: who.username });
    }

    if (body.action === "check") {
      const who = await me(await tokenFor(db, id));
      await db.from("ig_businesses").update({ last_error: null, username: who.username ?? null }).eq("id", id);
      return json({ ok: true, username: who.username });
    }

    if (body.action === "disconnect") {
      // Ours goes whatever Instagram says, so "disconnected" is always true.
      let note: string | null = null;
      try { await unsubscribe(await tokenFor(db, id)); }
      catch (e) { note = e instanceof Error ? e.message : String(e); }
      const { error } = await db.from("ig_tokens").delete().eq("business_id", id);
      if (error) throw new Error(error.message);
      await db.from("ig_businesses").update({
        ig_user_id: null, username: null, token_expires_at: null, last_error: null, enabled: false,
      }).eq("id", id);
      return json({ ok: true, note });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (body.action === "check") await db.from("ig_businesses").update({ last_error: message }).eq("id", id);
    return json({ error: message });
  }
});
