import type { SupabaseClient } from "npm:@supabase/supabase-js@2.45.0";
import type { Platform } from "./flow.ts";
import type { Tokens } from "./http.ts";
import * as threads from "./threads.ts";
import * as youtube from "./youtube.ts";
import * as tiktok from "./tiktok.ts";

const DAY = 86_400_000;

export async function secret(db: SupabaseClient, key: string): Promise<string> {
  const { data } = await db.from("app_secrets").select("value").eq("key", key).maybeSingle();
  return (data as { value?: string } | null)?.value ?? "";
}

/** Save what a platform handed over. A renewal that returns no new refresh
 *  token leaves the old one where it is. */
export async function saveTokens(db: SupabaseClient, accountId: string, t: Tokens): Promise<void> {
  const now = Date.now();
  const expires = t.expires_in ? new Date(now + t.expires_in * 1000).toISOString() : null;
  const { error } = await db.from("ar_tokens").upsert({
    account_id: accountId, access_token: t.access_token, expires_at: expires,
    refreshed_at: new Date(now).toISOString(),
    ...(t.refresh_token ? { refresh_token: t.refresh_token } : {}),
  });
  if (error) throw new Error(error.message);
}

interface Row { access_token: string; refresh_token: string | null; expires_at: string | null; refreshed_at: string }

/**
 * A working token for one account, renewed on the way past when it is due.
 *
 * Instagram's and Facebook's do not expire. Threads tokens last 60 days and
 * renew themselves, so that happens weekly. YouTube's last an hour and
 * TikTok's a day, each with a separate refresh token.
 */
export async function tokenFor(db: SupabaseClient, a: { id: string; platform: Platform }): Promise<string> {
  const { data, error } = await db.from("ar_tokens")
    .select("access_token, refresh_token, expires_at, refreshed_at").eq("account_id", a.id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("This account is not connected.");
  const row = data as Row;
  if (!row.expires_at) return row.access_token;
  const long = a.platform === "threads";
  const left = new Date(row.expires_at).getTime() - Date.now();
  const due = long ? Date.now() - new Date(row.refreshed_at).getTime() > 7 * DAY : left < 5 * 60_000;
  if (!due) return row.access_token;

  try {
    const next = await renew(db, a.platform, row);
    await saveTokens(db, a.id, next);
    if (long) {
      await db.from("ar_accounts").update({
        token_expires_at: new Date(Date.now() + (next.expires_in ?? 60 * 86_400) * 1000).toISOString(),
        last_error: null,
      }).eq("id", a.id);
    }
    return next.access_token;
  } catch (e) {
    const message = `Could not renew the connection: ${e instanceof Error ? e.message : e}`;
    await db.from("ar_accounts").update({ last_error: message }).eq("id", a.id);
    // A 60-day token may still have weeks left, so carry on with it.
    if (left > 0) return row.access_token;
    throw new Error(message);
  }
}

async function renew(db: SupabaseClient, platform: Platform, row: Row): Promise<Tokens> {
  if (platform === "threads") return threads.refresh(row.access_token);
  if (!row.refresh_token) throw new Error("There is nothing to renew it with. Connect it again.");
  const api = platform === "youtube" ? youtube : tiktok;
  return api.refresh(
    await secret(db, `${platform}_client_id`), await secret(db, `${platform}_client_secret`), row.refresh_token);
}
