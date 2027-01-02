// Auto-replies: what the admin page reads and writes.
//
// The rules themselves live in supabase/functions/_shared/replies/flow.ts and
// are imported, not copied, so "Try it" says what would really be sent.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isMissingRelation } from "@/lib/missingColumn";
import { PLATFORM_KEYS, type Flow, type Platform } from "../../supabase/functions/_shared/replies/flow";

export interface ReplyAccount {
  id: string;
  platform: Platform;
  enabled: boolean;
  external_id: string | null;
  username: string | null;
  token_expires_at: string | null;
  last_polled_at: string | null;
  last_event_at: string | null;
  last_error: string | null;
}
export interface ReplyBusiness { id: string; name: string; accounts: ReplyAccount[] }
export interface ReplyPerson {
  id: string;
  account_id: string;
  username: string | null;
  email: string | null;
  opted_out: boolean;
  updated_at: string;
}
export interface ReplyEvent {
  id: string;
  account_id: string;
  kind: "comment" | "dm";
  username: string | null;
  text: string | null;
  outcome: string | null;
  detail: string | null;
  created_at: string;
}

// The ar_* tables are not in the generated types until Lovable regenerates
// them, so this is the one place the client is used untyped.
type Result = { data: unknown; error: { code?: string; message: string } | null };
interface Query extends PromiseLike<Result> {
  select: (c: string) => Query;
  insert: (v: unknown) => Query;
  update: (v: unknown) => Query;
  delete: () => Query;
  eq: (c: string, v: unknown) => Query;
  order: (c: string, o?: { ascending: boolean }) => Query;
  limit: (n: number) => Query;
}
export const replyTable = (name: "ar_businesses" | "ar_accounts" | "ar_flows" | "ar_people" | "ar_events") =>
  (supabase as unknown as { from: (t: string) => Query }).from(name);

export const newFlow = (): Flow => ({
  id: "", name: "", enabled: true, platforms: ["instagram", "facebook"], on_comment: true, on_dm: true, any_comment: false,
  keywords: [], public_replies: ["Just sent it to your DMs!"], comment_replies: [],
  steps: [{ kind: "message", text: "", link: "" }],
});

/** What happened, in words. Unknown values show as themselves. */
export const OUTCOMES: Record<string, { label: string; tone: "green" | "red" | "amber" | "gray" }> = {
  sent: { label: "Replied", tone: "green" },
  ended: { label: "Flow ended", tone: "gray" },
  no_match: { label: "No keyword", tone: "gray" },
  off: { label: "Replies were off", tone: "amber" },
  already_sent: { label: "Already sent", tone: "gray" },
  opted_out: { label: "Opted out", tone: "gray" },
  stopped: { label: "Said stop", tone: "amber" },
  failed: { label: "Failed", tone: "red" },
};

/** The address Meta sends events to. */
export const webhookUrl = () =>
  `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/replies-webhook`;
/** Where YouTube and TikTok send the browser back to. Registered with each of
 *  them, so it has to match to the letter. */
export const returnUrl = () => `${window.location.origin}/admin/auto-replies`;

interface ConnectResult {
  username?: string | null;
  error?: string;
  /** The token covers more than one account or Page, so one has to be chosen. */
  choices?: Array<{ id: string; name: string }>;
  url?: string;
  state?: string;
}
export async function connectAccount(
  action: "connect" | "oauth_url" | "oauth_finish" | "check" | "disconnect",
  account_id: string,
  more: { token?: string; choice?: string; code?: string; redirect_uri?: string } = {},
): Promise<ConnectResult> {
  const { data, error } = await supabase.functions.invoke("replies-connect", { body: { action, account_id, ...more } });
  if (error) return { error: error.message };
  return (data ?? {}) as ConnectResult;
}

const PENDING = "cv-replies-oauth";

/** Off to YouTube or TikTok to sign in. What comes back has to carry the same
 *  state, in the same browser tab, or it is not the sign-in we started. */
export async function startSignIn(account_id: string): Promise<string | null> {
  const out = await connectAccount("oauth_url", account_id, { redirect_uri: returnUrl() });
  if (out.error || !out.url || !out.state) return out.error ?? "Could not start the sign-in.";
  sessionStorage.setItem(PENDING, JSON.stringify({ state: out.state, account_id }));
  window.location.assign(out.url);
  return null;
}

/** Back from signing in. Null when this page load is not that. The code works
 *  once, so the note is removed before it is used. */
export async function finishSignIn(params: URLSearchParams): Promise<ConnectResult | null> {
  const saved = sessionStorage.getItem(PENDING);
  const state = params.get("state");
  if (!saved || !state) return null;
  sessionStorage.removeItem(PENDING);
  const pending = JSON.parse(saved) as { state: string; account_id: string };
  if (pending.state !== state) return { error: "That sign-in didn't start here. Try connecting again." };
  const code = params.get("code");
  if (!code) return { error: params.get("error_description") ?? "The sign-in was cancelled." };
  return connectAccount("oauth_finish", pending.account_id, { code, redirect_uri: returnUrl() });
}

export function useReplyBusinesses() {
  const [rows, setRows] = useState<ReplyBusiness[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "notMigrated" | "error">("loading");
  const reload = useCallback(async () => {
    const [b, a] = await Promise.all([
      replyTable("ar_businesses").select("*").order("sort"),
      replyTable("ar_accounts").select("*"),
    ]);
    const error = b.error ?? a.error;
    if (error) { setState(isMissingRelation(error) ? "notMigrated" : "error"); return; }
    const accounts = (a.data ?? []) as Array<ReplyAccount & { business_id: string }>;
    setRows(((b.data ?? []) as Array<{ id: string; name: string }>).map(({ id, name }) => ({
      id, name,
      accounts: accounts.filter((x) => x.business_id === id)
        .sort((x, y) => PLATFORM_KEYS.indexOf(x.platform) - PLATFORM_KEYS.indexOf(y.platform)),
    })));
    setState("ready");
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { rows, state, reload };
}

/** One business's rows from one table. Null while loading, so switching
 *  business never shows the last one's people under the next one's name. */
export function useReplyRows<T>(table: "ar_flows" | "ar_people" | "ar_events", businessId: string) {
  const [got, setGot] = useState<{ key: string; rows: T[]; error: string | null } | null>(null);
  const key = `${table}:${businessId}`;
  const reload = useCallback(async () => {
    const order = table === "ar_people" ? "updated_at" : "created_at";
    const { data, error } = await replyTable(table).select("*").eq("business_id", businessId)
      .order(order, { ascending: table === "ar_flows" }).limit(200);
    setGot({ key: `${table}:${businessId}`, rows: (data ?? []) as T[], error: error?.message ?? null });
  }, [table, businessId]);
  useEffect(() => { void reload(); }, [reload]);
  const mine = got?.key === key ? got : null;
  return { rows: mine?.rows ?? null, error: mine?.error ?? null, reload };
}
