import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney } from "@/lib/adminOperations";

// `prospect_approvals` and `journey_nodes.checklist` aren't fully typed for
// this shape yet — same cast as Briefs.tsx / CLAUDE.md.
const db = supabase as unknown as { from: (table: string) => any };

// Four buckets, each from a table we own.
//
// Two of these used to come from a mirrored external board: "agents" was
// its inbox cards, "approvals" its approval cards. Both are read from the
// real thing now — "tasks" is Bree's own project_tasks in needs_review or
// blocked, "approvals" is agent_actions genuinely waiting on her decision.
// A mirror of a queue is a queue that can be wrong; these cannot.
export type NeedsYouBucket = "tasks" | "clients" | "money" | "approvals";

export interface NeedsYouItem {
  id: string;
  kind: string;
  bucket: NeedsYouBucket;
  title: string;
  issue_identifier: string | null;
  issue_url: string | null;
  /**
   * Whether this is hers to check off.
   *
   * False for an agent action awaiting approval: those are decided on the
   * agent's own card, and ticking one here would say "done" about work
   * that has not run. True for everything else — her own tasks, overdue
   * invoices, draft proposals, profiles and prospect batches.
   */
  checkable: boolean;
}

/** A task of Bree's that has stopped moving — needs her review, or is
 *  blocked and waiting on her to unblock it. */
interface MyTask {
  id: string;
  name: string;
  status: string;
  client_project_id: string;
}
/** An agent action that cannot run until she approves it — see
 *  canAutoExecute in _shared/agents/types.ts, the single gate on
 *  outward and destructive work. */
interface PendingAction {
  id: string | null;
  title: string | null;
  description: string | null;
  agent_name: string | null;
  kind: string | null;
}
interface ProspectBatchPending { batch: string; count: number }
interface DraftProposal { id: string; client_id: string; title: string }
interface OverdueInvoice { id: string; client_id: string; label: string; amount_cents: number; currency: string; due_date: string }
interface ProfileToReview { client_id: string }

/**
 * "Needs you now" — one list across her own stalled tasks, agent actions
 * awaiting approval, proposal drafts, client profiles ready for review,
 * pending prospect batches and overdue invoices.
 *
 * Every one of these is a question only Bree can answer, read from the
 * table that actually holds it. Nothing here is a mirror of anywhere else.
 */
export function useNeedsYouNow() {
  const [myTasks, setMyTasks] = useState<MyTask[] | null>(null);
  const [pendingActions, setPendingActions] = useState<PendingAction[] | null>(null);
  const [projectNames, setProjectNames] = useState<Record<string, string>>({});
  const [prospectBatches, setProspectBatches] = useState<ProspectBatchPending[] | null>(null);
  const [drafts, setDrafts] = useState<DraftProposal[] | null>(null);
  const [overdue, setOverdue] = useState<OverdueInvoice[] | null>(null);
  const [profiles, setProfiles] = useState<ProfileToReview[] | null>(null);
  const [clientNames, setClientNames] = useState<Record<string, string>>({});
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // Hers, and stopped. needs_review wants a decision; blocked wants
    // her to clear whatever is in the way. Both are states a task cannot
    // leave on its own.
    supabase.from("project_tasks")
      .select("id, name, status, client_project_id")
      .eq("assignee_kind", "admin")
      .in("status", ["needs_review", "blocked"])
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) { toast.error(error.message); return; }
        setMyTasks((data ?? []) as MyTask[]);
      });

    db.from("agent_pending_actions_v").select("id, title, description, agent_name, kind")
      .then(({ data, error }: { data: PendingAction[] | null; error: { message: string } | null }) => {
        // Reported, not thrown: losing this one bucket should not cost the
        // page the other five.
        if (error) { toast.error(error.message); setPendingActions([]); return; }
        setPendingActions(data ?? []);
      });

    supabase.from("client_projects").select("id, name")
      .then(({ data, error }) => {
        if (error) { toast.error(error.message); return; }
        setProjectNames(Object.fromEntries((data ?? []).map((p) => [p.id, p.name])));
      });

    db.from("prospect_approvals").select("batch").eq("status", "pending")
      .then(({ data, error }: { data: { batch: string }[] | null; error: { message: string } | null }) => {
        if (error) { toast.error(error.message); return; }
        const counts = new Map<string, number>();
        for (const row of data ?? []) counts.set(row.batch, (counts.get(row.batch) ?? 0) + 1);
        setProspectBatches(Array.from(counts, ([batch, count]) => ({ batch, count })).sort((a, b) => b.batch.localeCompare(a.batch)));
      });

    supabase.from("client_proposals").select("id, client_id, title").eq("status", "draft")
      .then(({ data, error }) => {
        if (error) { toast.error(error.message); return; }
        setDrafts((data ?? []) as DraftProposal[]);
      });

    const today = new Date().toISOString().slice(0, 10);
    supabase.from("project_invoices")
      .select("id, client_id, label, amount_cents, currency, due_date")
      .eq("status", "sent").lt("due_date", today)
      .then(({ data, error }) => {
        if (error) { toast.error(error.message); return; }
        setOverdue((data ?? []) as OverdueInvoice[]);
      });

    db.from("journey_nodes").select("client_id, checklist").eq("key", "intake")
      .then(({ data, error }: { data: { client_id: string; checklist: unknown }[] | null; error: { message: string } | null }) => {
        if (error) { toast.error(error.message); return; }
        const ready = (data ?? []).filter((node) => {
          const items = Array.isArray(node.checklist) ? node.checklist as { key: string; done: boolean }[] : [];
          const onboarded = items.find((it) => it.key === "intake.onboarding_completed");
          const reviewed = items.find((it) => it.key === "intake.summary_reviewed");
          return Boolean(onboarded?.done) && reviewed && !reviewed.done;
        });
        setProfiles(ready.map((node) => ({ client_id: node.client_id })));
      });

    supabase.from("clients").select("id, business_name, contact_name")
      .then(({ data, error }) => {
        if (error) { toast.error(error.message); return; }
        setClientNames(Object.fromEntries((data ?? []).map((c) => [c.id, c.contact_name || c.business_name || "Untitled client"])));
      });
  }, [reloadKey]);

  const loading = myTasks === null || pendingActions === null || prospectBatches === null
    || drafts === null || overdue === null || profiles === null;

  const items = useMemo<NeedsYouItem[] | null>(() => {
    if (loading) return null;
    const fromMyTasks: NeedsYouItem[] = (myTasks ?? []).map((t) => ({
      id: `task-${t.id}`,
      kind: t.status === "blocked" ? "blocked task" : "task to review",
      bucket: "tasks",
      title: `${t.name}${projectNames[t.client_project_id] ? ` · ${projectNames[t.client_project_id]}` : ""}`,
      issue_identifier: null,
      issue_url: `/admin/tasks?task=${t.id}`,
      checkable: true,
    }));
    const fromPendingApprovals: NeedsYouItem[] = (pendingActions ?? []).map((a, i) => ({
      id: `action-${a.id ?? i}`,
      kind: "agent action",
      bucket: "approvals",
      title: `${a.agent_name ?? "An agent"} wants to ${a.title ?? a.description ?? a.kind ?? "run an action"}`,
      issue_identifier: null,
      issue_url: "/admin/agents",
      // Decided on the agent's own card, not ticked off here.
      checkable: false,
    }));
    const fromProspects: NeedsYouItem[] = (prospectBatches ?? []).map((b) => ({
      id: `prospect-${b.batch}`,
      kind: "prospect approvals",
      bucket: "clients",
      title: `${b.count} prospect${b.count === 1 ? "" : "s"} pending review — batch ${b.batch}`,
      issue_identifier: null,
      issue_url: "/admin/approvals",
      checkable: true,
    }));
    const fromDrafts: NeedsYouItem[] = (drafts ?? []).map((d) => ({
      id: `draft-${d.id}`,
      kind: "proposal draft",
      bucket: "clients",
      title: `Draft proposal "${d.title}" for ${clientNames[d.client_id] ?? "a client"} not yet sent`,
      issue_identifier: null,
      issue_url: "/admin/proposals",
      checkable: true,
    }));
    const fromProfiles: NeedsYouItem[] = (profiles ?? []).map((p) => ({
      id: `profile-${p.client_id}`,
      kind: "client profile",
      bucket: "clients",
      title: `${clientNames[p.client_id] ?? "A client"}'s intake summary is ready for your review`,
      issue_identifier: null,
      issue_url: `/admin/clients/${p.client_id}`,
      checkable: true,
    }));
    const fromOverdue: NeedsYouItem[] = (overdue ?? []).map((inv) => ({
      id: `invoice-${inv.id}`,
      kind: "overdue invoice",
      bucket: "money",
      title: `${clientNames[inv.client_id] ?? "A client"} · ${inv.label} · ${formatMoney(inv.amount_cents, inv.currency)} overdue since ${new Date(`${inv.due_date}T12:00:00`).toLocaleDateString()}`,
      issue_identifier: null,
      issue_url: "/admin/payments",
      checkable: true,
    }));
    return [...fromMyTasks, ...fromPendingApprovals, ...fromDrafts, ...fromProfiles, ...fromProspects, ...fromOverdue];
  }, [loading, myTasks, pendingActions, projectNames, prospectBatches, drafts, overdue, profiles, clientNames]);

  return { items, reload: () => setReloadKey((k) => k + 1) };
}
