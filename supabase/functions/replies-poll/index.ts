// Every five minutes: look for new comments on every account that is on.
//
// Instagram, Facebook and Threads only push comments to apps Meta has
// approved, and YouTube and TikTok have nothing a small app can use, so
// asking is the one way that works everywhere. Called by pg_cron with the
// shared secret.
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { hasAgentSecret } from "../_shared/webhook-auth.ts";
import type { Account } from "../_shared/replies/handle.ts";
import { ACCOUNT, liveChannel, liveStore } from "../_shared/replies/live.ts";
import { answerAll, pollSince } from "../_shared/replies/poll.ts";
import { tokenFor } from "../_shared/replies/tokens.ts";
import * as meta from "../_shared/replies/meta.ts";
import * as threads from "../_shared/replies/threads.ts";
import * as youtube from "../_shared/replies/youtube.ts";
import * as tiktok from "../_shared/replies/tiktok.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
type Row = Account & { poll_from: string | null; last_polled_at: string | null };

async function pollOne(a: Row) {
  const started = new Date();
  let problem: string | null;
  try {
    const since = pollSince(a.poll_from, a.last_polled_at, started);
    const token = await tokenFor(db, a);
    const comments = a.platform === "threads" ? await threads.commentsSince(token, since)
      : a.platform === "youtube" ? await youtube.commentsSince(token, a.external_id, since)
      : a.platform === "tiktok" ? await tiktok.commentsSince(token, a.external_id, since)
      : await meta.commentsSince(a.platform, token, a.external_id, since);
    problem = await answerAll(a, comments, liveStore(db), liveChannel(db));
  } catch (e) {
    problem = e instanceof Error ? e.message : String(e);
  }
  // A run that stopped early leaves the mark where it was, so the next one
  // reads the same stretch again.
  await db.from("ar_accounts").update({
    last_error: problem, ...(problem ? {} : { last_polled_at: started.toISOString() }),
  }).eq("id", a.id);
}

Deno.serve(async (req) => {
  if (!hasAgentSecret(req)) return new Response("Unauthorized", { status: 401 });
  const { data, error } = await db.from("ar_accounts").select(`${ACCOUNT}, poll_from, last_polled_at`)
    .eq("enabled", true).not("external_id", "is", null);
  if (error) return new Response(error.message, { status: 500 });
  await Promise.all((data as Row[]).map(pollOne));
  return new Response(JSON.stringify({ accounts: data.length }), { headers: { "Content-Type": "application/json" } });
});
