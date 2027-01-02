import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import { refresh } from "./graph.ts";

const DAY = 86_400_000;

/**
 * The token for one business, renewed on the way past when it is over a week
 * old. Tokens last 60 days. Renewing on use rather than on a timer means an
 * account with no comments, no DMs and nobody opening the page for 60 days
 * lapses, and the page shows the date so that is visible before it happens.
 */
export async function tokenFor(db: SupabaseClient, businessId: string): Promise<string> {
  const { data, error } = await db.from("ig_tokens")
    .select("access_token, refreshed_at").eq("business_id", businessId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("This account is not connected.");
  const row = data as { access_token: string; refreshed_at: string };
  if (Date.now() - new Date(row.refreshed_at).getTime() < 7 * DAY) return row.access_token;
  try {
    const next = await refresh(row.access_token);
    const expires = new Date(Date.now() + next.expires_in * 1000).toISOString();
    await db.from("ig_tokens").update({
      access_token: next.access_token, refreshed_at: new Date().toISOString(),
    }).eq("business_id", businessId);
    await db.from("ig_businesses").update({ token_expires_at: expires, last_error: null }).eq("id", businessId);
    return next.access_token;
  } catch (e) {
    // The old one may still have weeks left, so say so and carry on with it.
    await db.from("ig_businesses").update({
      last_error: `Could not renew the connection: ${e instanceof Error ? e.message : e}`,
    }).eq("id", businessId);
    return row.access_token;
  }
}
