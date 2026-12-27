// The Projects directory: one row per project, across every client.
//
// Project-first navigation, decided from the real data rather than from
// taste. The shape of this agency is a handful of clients where most have
// exactly one project and one has nine — so a Clients-first tree makes
// every route to work start with a click that eliminates almost nothing.
// Projects is therefore the directory and the path to work; Clients keeps
// its own page for what is genuinely client-level.
//
// Everything here is pure except the hook at the foot. That is deliberate:
// each of these is a decision that is invisible in a screenshot. Which
// invoices count as owed. Whether an archived project is filtered out or
// merely dimmed. What a project with no tasks at all reports as its state.
// Those go wrong quietly — the row still renders.

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { countsFor, type TaskCounts } from "@/lib/taskCounts";
import {
  useClientDirectory,
  type DirectoryClient,
  type DirectoryProject,
} from "@/lib/useClientDirectory";

export interface InvoiceRow {
  client_project_id: string | null;
  amount_cents: number | null;
  status: string | null;
}

function normalised(status: string | null | undefined): string {
  return (status ?? "").trim().toLowerCase();
}

/** Cancelled money is not money. Mirrors @/lib/projectInvoices. */
function isVoid(status: string | null | undefined): boolean {
  const s = normalised(status);
  return s === "void" || s === "voided";
}

/**
 * Cents still owed, per project id.
 *
 * Owed is everything that is neither void nor paid — including an invoice
 * that has not been sent yet. That is the number Bree needs on a directory:
 * "what is still to come off this project", not "what is overdue". A
 * project with nothing outstanding is absent from the map rather than
 * present as 0, so callers cannot tell "no invoices" from "all paid" by
 * accident; use `owedFor` and get 0 either way.
 */
export function owedByProject(rows: InvoiceRow[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of rows) {
    if (!row.client_project_id) continue;
    if (isVoid(row.status) || normalised(row.status) === "paid") continue;
    const cents = row.amount_cents ?? 0;
    if (cents === 0) continue;
    out.set(row.client_project_id, (out.get(row.client_project_id) ?? 0) + cents);
  }
  return out;
}

export function owedFor(owed: Map<string, number>, projectId: string): number {
  return owed.get(projectId) ?? 0;
}

export type SignalTone = "red" | "amber" | "green" | "gray";

export interface ProjectSignal {
  label: string;
  tone: SignalTone;
}

/**
 * The one thing worth printing about a project's state, in priority order.
 *
 * Blocked beats needs-review beats everything, because blocked is the only
 * state where the work has stopped and someone has to do something. An
 * archived project reports as archived whatever its tasks say — its
 * numbers are history, not a to-do list.
 */
export function projectSignal(row: { archived: boolean; counts: TaskCounts }): ProjectSignal {
  if (row.archived) return { label: "Archived", tone: "gray" };
  const { blocked, needsReview, total, open } = row.counts;
  if (blocked > 0) return { label: `${blocked} blocked`, tone: "red" };
  if (needsReview > 0) return { label: `${needsReview} to review`, tone: "amber" };
  // No tasks is not "done". A project nobody has written a task for is a
  // project nobody has started, and printing "Complete" for it would be
  // the single most misleading thing on this page.
  if (total === 0) return { label: "No tasks yet", tone: "gray" };
  if (open === 0) return { label: "All done", tone: "green" };
  return { label: `${open} open`, tone: "green" };
}

export interface ProjectDirectoryRow {
  id: string;
  name: string;
  clientId: string;
  clientName: string;
  type: string;
  status: string;
  archived: boolean;
  counts: TaskCounts;
  owedCents: number;
  signal: ProjectSignal;
}

export function clientLabel(client: Pick<DirectoryClient, "business_name" | "contact_name"> | undefined): string {
  if (!client) return "Unknown client";
  return client.contact_name || client.business_name || "Untitled client";
}

export function buildProjectRows(input: {
  projectsByClient: Map<string, DirectoryProject[]>;
  clients: DirectoryClient[];
  counts: Map<string, TaskCounts>;
  owed: Map<string, number>;
}): ProjectDirectoryRow[] {
  const byId = new Map(input.clients.map((c) => [c.id, c]));
  const rows: ProjectDirectoryRow[] = [];
  for (const projects of input.projectsByClient.values()) {
    for (const p of projects) {
      const client = byId.get(p.client_id);
      const archived = normalised(p.status) === "archived";
      const counts = countsFor(input.counts, p.id);
      const row: ProjectDirectoryRow = {
        id: p.id,
        name: p.name,
        clientId: p.client_id,
        clientName: clientLabel(client),
        type: p.type,
        status: p.status,
        archived,
        counts,
        owedCents: owedFor(input.owed, p.id),
        signal: { label: "", tone: "gray" },
      };
      row.signal = projectSignal(row);
      rows.push(row);
    }
  }
  return rows;
}

export type ProjectStatusFilter = "active" | "archived" | "all";

export interface ProjectFilters {
  query: string;
  clientId: string | "all";
  type: string | "all";
  status: ProjectStatusFilter;
}

export const EMPTY_FILTERS: ProjectFilters = {
  query: "", clientId: "all", type: "all", status: "active",
};

/**
 * Search matches the project name AND the client name, because "Menovia"
 * is how Bree thinks of four of these projects and none of them has it in
 * the title.
 */
export function filterProjectRows(
  rows: ProjectDirectoryRow[],
  filters: ProjectFilters,
): ProjectDirectoryRow[] {
  const q = filters.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.status === "active" && row.archived) return false;
    if (filters.status === "archived" && !row.archived) return false;
    if (filters.clientId !== "all" && row.clientId !== filters.clientId) return false;
    if (filters.type !== "all" && row.type !== filters.type) return false;
    if (q && !row.name.toLowerCase().includes(q) && !row.clientName.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });
}

export interface ProjectGroup {
  clientId: string;
  clientName: string;
  rows: ProjectDirectoryRow[];
}

/**
 * Grouped by client, clients in alphabetical order, and within a client the
 * order the rows arrived in (newest project first, from the query).
 * Archived rows sink to the bottom of their group so a long-finished
 * project never sits above live work.
 */
export function groupByClient(rows: ProjectDirectoryRow[]): ProjectGroup[] {
  const groups = new Map<string, ProjectGroup>();
  for (const row of rows) {
    const g = groups.get(row.clientId)
      ?? { clientId: row.clientId, clientName: row.clientName, rows: [] };
    g.rows.push(row);
    groups.set(row.clientId, g);
  }
  const out = [...groups.values()];
  for (const g of out) {
    g.rows.sort((a, b) => Number(a.archived) - Number(b.archived));
  }
  out.sort((a, b) => a.clientName.localeCompare(b.clientName));
  return out;
}

/** Every type present in the data, for the filter, in label order. */
export function typesPresent(rows: ProjectDirectoryRow[]): string[] {
  return [...new Set(rows.map((r) => r.type))].filter(Boolean).sort();
}

export function formatOwed(cents: number): string {
  if (cents === 0) return "—";
  return (cents / 100).toLocaleString(undefined, {
    style: "currency", currency: "USD", maximumFractionDigits: 0,
  });
}

// ------------------------------------------------------------------ hook

export interface ProjectDirectory {
  rows: ProjectDirectoryRow[];
  clients: DirectoryClient[];
  loading: boolean;
  reload: () => void;
}

/**
 * The client directory (clients, projects, task counts — three queries)
 * plus one more for the money. Kept out of useClientDirectory so the
 * Clients page does not pay for a column it does not print.
 */
export function useProjectDirectory(): ProjectDirectory {
  const { clients, projectsByClient, counts, loading, reload } = useClientDirectory();
  const [owed, setOwed] = useState<Map<string, number>>(new Map());
  const [owedLoading, setOwedLoading] = useState(true);

  const loadOwed = useCallback(async () => {
    setOwedLoading(true);
    const { data, error } = await supabase
      .from("project_invoices")
      .select("client_project_id, amount_cents, status");
    // Reported, not thrown: a failed invoice query should cost this page
    // its Owed column, not its list of projects.
    if (error) toast.error(error.message);
    setOwed(owedByProject((data ?? []) as InvoiceRow[]));
    setOwedLoading(false);
  }, []);

  useEffect(() => { void loadOwed(); }, [loadOwed]);

  return {
    rows: buildProjectRows({ projectsByClient, clients, counts, owed }),
    clients,
    loading: loading || owedLoading,
    reload: () => { reload(); void loadOwed(); },
  };
}
