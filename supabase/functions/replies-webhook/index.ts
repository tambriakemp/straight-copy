// Meta tells us somebody commented or sent a DM, on Instagram or Facebook.
//
// Public endpoint (verify_jwt = false): Meta has no Supabase JWT to send. The
// proof is the signature over the raw body, and with no app secret saved
// everything is refused — this endpoint sends messages as Bree's businesses,
// so "not set up yet" has to mean closed, not open.
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { handleDelivery, type Delivery } from "../_shared/replies/handle.ts";
import { liveChannel, liveStore } from "../_shared/replies/live.ts";
import { signatureOk } from "../_shared/replies/signature.ts";
import { secret } from "../_shared/replies/tokens.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async (req) => {
  // Meta's one-time check when the callback address is saved.
  if (req.method === "GET") {
    const q = new URL(req.url).searchParams;
    const want = await secret(db, "meta_verify_token");
    if (want && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === want) {
      return new Response(q.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
    }
    return new Response("Forbidden", { status: 403 });
  }
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const raw = await req.text();
  const ok = await signatureOk(raw, req.headers.get("x-hub-signature-256"), await secret(db, "meta_app_secret"));
  if (!ok) return new Response("Bad signature", { status: 401 });

  try {
    await handleDelivery(JSON.parse(raw) as Delivery, liveStore(db), liveChannel(db));
  } catch (e) {
    // A 500 makes Meta redeliver. Events already claimed are skipped then, so
    // that only picks up what never got as far as being recorded.
    console.error("replies-webhook", e instanceof Error ? e.message : e);
    return new Response("Error", { status: 500 });
  }
  return new Response("ok");
});
