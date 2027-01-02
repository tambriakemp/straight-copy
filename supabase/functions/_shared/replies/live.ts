// The real database and the real platforms, for handle.ts.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import type { Account, Channel, Person, Store } from "./handle.ts";
import type { Flow } from "./flow.ts";
import { replyToComment, sendMessage } from "./meta.ts";
import { tokenFor } from "./tokens.ts";
import * as threads from "./threads.ts";
import * as youtube from "./youtube.ts";
import * as tiktok from "./tiktok.ts";

function must<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export const ACCOUNT = "id, business_id, platform, external_id, enabled";
const PERSON = "id, scoped_id, commenter_id, username, opted_out, flow_id, position, updated_at, version";

export function liveStore(db: SupabaseClient): Store {
  const store: Store = {
    async account(platform, externalId) {
      const row = must(await db.from("ar_accounts").select(ACCOUNT)
        .eq("platform", platform).eq("external_id", externalId).maybeSingle()) as Account | null;
      if (row) await db.from("ar_accounts").update({ last_event_at: new Date().toISOString() }).eq("id", row.id);
      return row;
    },
    async claim(a, event_key, kind, commenter_id, username) {
      const { data, error } = await db.from("ar_events")
        .insert({ business_id: a.business_id, account_id: a.id, event_key, kind, commenter_id, username })
        .select("id").single();
      if (error?.code === "23505") return null;
      if (error) throw new Error(error.message);
      return (data as { id: string }).id;
    },
    async finish(id, result) {
      must(await db.from("ar_events").update({
        ...result, text: result.text?.slice(0, 500) ?? null,
      }).eq("id", id));
    },
    async flows(a) {
      return must(await db.from("ar_flows").select("*").eq("business_id", a.business_id)
        .eq("enabled", true).order("created_at")) as Flow[];
    },
    async person(a, by, id) {
      return must(await db.from("ar_people").select(PERSON).eq("account_id", a.id).eq(by, id)
        .order("updated_at", { ascending: false }).limit(1).maybeSingle()) as Person | null;
    },
    async createPerson(a, scoped_id, commenter_id, username) {
      const { data, error } = await db.from("ar_people")
        .insert({ business_id: a.business_id, account_id: a.id, scoped_id, commenter_id, username })
        .select(PERSON).single();
      if (error?.code === "23505") return (await store.person(a, "scoped_id", scoped_id))!;
      if (error) throw new Error(error.message);
      return data as Person;
    },
    async move(person, patch) {
      const rows = must(await db.from("ar_people")
        .update({ ...patch, version: person.version + 1, updated_at: new Date().toISOString() })
        .eq("id", person.id).eq("version", person.version).select("id")) as unknown[];
      return rows.length > 0;
    },
    async sentRecently(a, commenter_id, flow_id) {
      const rows = must(await db.from("ar_events").select("id")
        .eq("account_id", a.id).eq("commenter_id", commenter_id).eq("flow_id", flow_id)
        .eq("kind", "comment").eq("outcome", "sent")
        .gte("created_at", new Date(Date.now() - 86_400_000).toISOString()).limit(1)) as unknown[];
      return rows.length > 0;
    },
  };
  return store;
}

const meta = (a: Account): "instagram" | "facebook" => {
  if (a.platform === "instagram" || a.platform === "facebook") return a.platform;
  throw new Error("This platform has no DMs.");
};

export function liveChannel(db: SupabaseClient): Channel {
  return {
    async privateReply(a, comment_id, text) {
      const out = await sendMessage(meta(a), await tokenFor(db, a), a.external_id, { comment_id }, text);
      return out.recipient_id ?? null;
    },
    async dm(a, id, text) {
      await sendMessage(meta(a), await tokenFor(db, a), a.external_id, { id }, text);
    },
    async publicReply(a, c, text) {
      const token = await tokenFor(db, a);
      if (a.platform === "threads") await threads.reply(token, c, text);
      else if (a.platform === "youtube") await youtube.reply(token, c, text);
      else if (a.platform === "tiktok") await tiktok.reply(token, a.external_id, c, text);
      else await replyToComment(a.platform, token, c.id, text);
    },
  };
}
