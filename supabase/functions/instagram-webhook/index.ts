// Instagram tells us somebody commented or sent a DM.
//
// Public endpoint (verify_jwt = false): Meta has no Supabase JWT to send. The
// proof is the signature over the raw body, and with no app secret saved
// everything is refused — this endpoint sends messages as Bree's businesses,
// so "not set up yet" has to mean closed, not open.
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { handleDelivery, type Business, type Delivery, type Instagram, type Person, type Store } from "../_shared/instagram/handle.ts";
import type { Flow } from "../_shared/instagram/flow.ts";
import { replyToComment, sendMessage } from "../_shared/instagram/graph.ts";
import { signatureOk } from "../_shared/instagram/signature.ts";
import { tokenFor } from "../_shared/instagram/tokens.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function secret(key: string): Promise<string> {
  const { data } = await db.from("app_secrets").select("value").eq("key", key).maybeSingle();
  return (data as { value?: string } | null)?.value ?? "";
}

function must<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

const PERSON = "id, username, opted_out, flow_id, position, updated_at, version";

const store: Store = {
  async business(igUserId) {
    const row = must(await db.from("ig_businesses").select("id, ig_user_id, enabled")
      .eq("ig_user_id", igUserId).maybeSingle()) as Business | null;
    if (row) await db.from("ig_businesses").update({ last_event_at: new Date().toISOString() }).eq("id", row.id);
    return row;
  },
  async claim(business_id, event_key, kind, username) {
    const { data, error } = await db.from("ig_events")
      .insert({ business_id, event_key, kind, username }).select("id").single();
    if (error?.code === "23505") return null;
    if (error) throw new Error(error.message);
    return (data as { id: string }).id;
  },
  async finish(id, result) {
    must(await db.from("ig_events").update({
      ...result, text: result.text?.slice(0, 500) ?? null,
    }).eq("id", id));
  },
  async flows(business_id) {
    return must(await db.from("ig_flows").select("*").eq("business_id", business_id)
      .eq("enabled", true).order("created_at")) as Flow[];
  },
  async person(business_id, scoped_id) {
    return must(await db.from("ig_people").select(PERSON)
      .eq("business_id", business_id).eq("scoped_id", scoped_id).maybeSingle()) as Person | null;
  },
  async createPerson(business_id, scoped_id, username) {
    const { data, error } = await db.from("ig_people")
      .insert({ business_id, scoped_id, username }).select(PERSON).single();
    if (error?.code === "23505") return (await store.person(business_id, scoped_id))!;
    if (error) throw new Error(error.message);
    return data as Person;
  },
  async move(person, patch) {
    const rows = must(await db.from("ig_people")
      .update({ ...patch, version: person.version + 1, updated_at: new Date().toISOString() })
      .eq("id", person.id).eq("version", person.version).select("id")) as unknown[];
    return rows.length > 0;
  },
  async sentRecently(business_id, scoped_id, flow_id) {
    const rows = must(await db.from("ig_events").select("id")
      .eq("business_id", business_id).eq("scoped_id", scoped_id).eq("flow_id", flow_id)
      .eq("kind", "comment").eq("outcome", "sent")
      .gte("created_at", new Date(Date.now() - 86_400_000).toISOString()).limit(1)) as unknown[];
    return rows.length > 0;
  },
};

const ig: Instagram = {
  async privateReply(b, comment_id, text) {
    const out = await sendMessage(await tokenFor(db, b.id), b.ig_user_id, { comment_id }, text);
    return out.recipient_id ?? null;
  },
  async publicReply(b, commentId, text) {
    await replyToComment(await tokenFor(db, b.id), commentId, text);
  },
  async dm(b, id, text) {
    await sendMessage(await tokenFor(db, b.id), b.ig_user_id, { id }, text);
  },
};

Deno.serve(async (req) => {
  // Meta's one-time check when the callback address is saved.
  if (req.method === "GET") {
    const q = new URL(req.url).searchParams;
    const want = await secret("instagram_verify_token");
    if (want && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === want) {
      return new Response(q.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
    }
    return new Response("Forbidden", { status: 403 });
  }
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const raw = await req.text();
  const appSecret = await secret("instagram_app_secret");
  if (!(await signatureOk(raw, req.headers.get("x-hub-signature-256"), appSecret))) {
    return new Response("Bad signature", { status: 401 });
  }
  try {
    await handleDelivery(JSON.parse(raw) as Delivery, store, ig);
  } catch (e) {
    // A 500 makes Meta redeliver. Events already claimed are skipped then, so
    // that only picks up what never got as far as being recorded.
    console.error("instagram-webhook", e instanceof Error ? e.message : e);
    return new Response("Error", { status: 500 });
  }
  return new Response("ok");
});
