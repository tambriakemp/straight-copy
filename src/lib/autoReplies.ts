// Instagram auto-replies: what the admin page reads and writes.
//
// The rules themselves live in supabase/functions/_shared/instagram/flow.ts
// and are imported, not copied, so "Try it" says what would really be sent.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isMissingRelation } from "@/lib/missingColumn";
import type { Flow } from "../../supabase/functions/_shared/instagram/flow";

export interface IgBusiness {
  id: string;
  name: string;
  enabled: boolean;
  ig_user_id: string | null;
  username: string | null;
  token_expires_at: string | null;
  last_event_at: string | null;
  last_error: string | null;
}
export interface IgPerson {
  id: string;
  username: string | null;
  email: string | null;
  opted_out: boolean;
  updated_at: string;
}
export interface IgEvent {
  id: string;
  kind: "comment" | "dm";
  username: string | null;
  text: string | null;
  flow_id: string | null;
  outcome: string | null;
  detail: string | null;
  created_at: string;
}

// The ig_* tables are not in the generated types until Lovable regenerates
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
export const igTable = (name: "ig_businesses" | "ig_flows" | "ig_people" | "ig_events") =>
  (supabase as unknown as { from: (t: string) => Query }).from(name);

export const newFlow = (): Flow => ({
  id: "", name: "", enabled: true, on_comment: true, on_dm: true, any_comment: false,
  keywords: [], public_replies: ["Just sent it to your DMs!"],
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
  `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/instagram-webhook`;

export async function connectInstagram(
  action: "connect" | "check" | "disconnect", business_id: string, token?: string,
): Promise<{ username?: string; error?: string }> {
  const { data, error } = await supabase.functions.invoke("instagram-connect", {
    body: { action, business_id, token },
  });
  if (error) return { error: error.message };
  return (data ?? {}) as { username?: string; error?: string };
}

export function useIgBusinesses() {
  const [rows, setRows] = useState<IgBusiness[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "notMigrated" | "error">("loading");
  const reload = useCallback(async () => {
    const { data, error } = await igTable("ig_businesses").select("*").order("sort");
    if (error) { setState(isMissingRelation(error) ? "notMigrated" : "error"); return; }
    setRows((data ?? []) as IgBusiness[]);
    setState("ready");
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { rows, state, reload };
}

/** One business's rows from one table. Null while loading, so switching
 *  business never shows the last one's people under the next one's name. */
export function useIgRows<T>(table: "ig_flows" | "ig_people" | "ig_events", businessId: string) {
  const [got, setGot] = useState<{ key: string; rows: T[]; error: string | null } | null>(null);
  const key = `${table}:${businessId}`;
  const reload = useCallback(async () => {
    const order = table === "ig_people" ? "updated_at" : "created_at";
    const { data, error } = await igTable(table).select("*").eq("business_id", businessId)
      .order(order, { ascending: table === "ig_flows" }).limit(200);
    setGot({ key: `${table}:${businessId}`, rows: (data ?? []) as T[], error: error?.message ?? null });
  }, [table, businessId]);
  useEffect(() => { void reload(); }, [reload]);
  const mine = got?.key === key ? got : null;
  return { rows: mine?.rows ?? null, error: mine?.error ?? null, reload };
}
