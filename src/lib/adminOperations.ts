import { loadProcessorPayments } from "@/lib/paymentConnections";
import { paymentsAsInvoices, type MoneyInvoice } from "@/lib/moneyRollup";
import { supabase } from "@/integrations/supabase/client";

export type ClientSignals = {
  proposalPending: boolean;
  balanceDue: boolean;
  previewAwaitingApproval: boolean;
};

export type ProposalRollup = {
  id: string;
  client_id: string;
  client_project_id: string;
  title: string;
  status: string;
  sent_at: string | null;
  first_viewed_at: string | null;
  client_signed_at: string | null;
  agency_countersigned_at: string | null;
  declined_at: string | null;
  decline_reason: string | null;
  created_at: string;
  total_cents: number | null;
  version: number;
  /** Rows sharing this are versions of one proposal. */
  version_group_id: string | null;
};

export type InvoiceRollup = {
  id: string;
  client_id: string;
  client_project_id: string;
  schedule_id: string | null;
  label: string;
  amount_cents: number;
  currency: string;
  due_date: string | null;
  /** When it was actually collected. Today's money card and the Money
   *  page's six-month bars both key off this rather than due_date. */
  paid_at: string | null;
  status: string;
  surecart_checkout_id?: string | null;
  /** "Stripe" or "SureCart" when the row is a payment those brought in,
   *  not an invoice raised here. See paymentsAsInvoices. */
  source?: string;
};

export type ProjectRollup = {
  id: string;
  client_id: string;
  name: string;
  status: string;
};

export type PreviewRollup = {
  id: string;
  client_project_id: string | null;
  name: string;
  slug: string;
};

export type AdminOperations = {
  proposals: ProposalRollup[];
  invoices: InvoiceRollup[];
  projects: ProjectRollup[];
  previewsAwaitingApproval: PreviewRollup[];
  clientNames: Record<string, string>;
  signals: Record<string, ClientSignals>;
};

export async function loadAdminOperations(): Promise<AdminOperations> {
  const [proposalsRes, invoicesRes, projectsRes, previewsRes, approvalsRes, clientsRes, payments] = await Promise.all([
    supabase.from("client_proposals")
      // The whole trail, not just status: the Proposals page reads where a
      // proposal got to from its timestamps, because `status` is kept by
      // several writers and can lag behind them. See @/lib/proposalStatus.
      .select("id, client_id, client_project_id, title, status, sent_at, first_viewed_at, client_signed_at, agency_countersigned_at, declined_at, decline_reason, created_at, total_cents, version, version_group_id")
      .order("created_at", { ascending: false }),
    supabase.from("project_invoices")
      .select("id, client_id, client_project_id, schedule_id, label, amount_cents, currency, due_date, paid_at, status, surecart_checkout_id")
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase.from("client_projects").select("id, client_id, name, status").order("created_at", { ascending: false }),
    supabase.from("preview_projects")
      .select("id, client_project_id, name, slug")
      .eq("archived", false),
    supabase.from("preview_approvals").select("project_id"),
    supabase.from("clients").select("id, business_name, contact_name"),
    // Never fatal: a Stripe or SureCart hiccup must not blank the page
    // that shows the invoices.
    loadProcessorPayments().catch(() => []),
  ]);

  const error = proposalsRes.error ?? invoicesRes.error ?? projectsRes.error
    ?? previewsRes.error ?? approvalsRes.error ?? clientsRes.error;
  if (error) throw error;

  const proposals = (proposalsRes.data ?? []) as ProposalRollup[];
  const ownInvoices = (invoicesRes.data ?? []) as InvoiceRollup[];
  // Payments Stripe and SureCart took that no invoice here accounts for,
  // counted as paid alongside the invoices so every money figure agrees.
  const invoices: InvoiceRollup[] = [
    ...ownInvoices,
    ...paymentsAsInvoices(payments, ownInvoices as MoneyInvoice[]).map((p) => ({
      ...p, schedule_id: null, currency: "usd", paid_at: p.paid_at ?? null,
    })),
  ];
  const projects = (projectsRes.data ?? []) as ProjectRollup[];
  const approvedPreviewIds = new Set((approvalsRes.data ?? []).map((row) => row.project_id));
  const previewsAwaitingApproval = ((previewsRes.data ?? []) as PreviewRollup[])
    .filter((preview) => preview.client_project_id && !approvedPreviewIds.has(preview.id));
  const clientNames = Object.fromEntries((clientsRes.data ?? []).map((client) => [
    client.id,
    client.contact_name || client.business_name || "Untitled client",
  ]));
  const projectById = Object.fromEntries(projects.map((project) => [project.id, project]));
  const signals: Record<string, ClientSignals> = {};
  const signalFor = (clientId: string) => (signals[clientId] ??= {
    proposalPending: false,
    balanceDue: false,
    previewAwaitingApproval: false,
  });

  proposals.filter((proposal) => proposal.status === "sent" && !proposal.client_signed_at)
    .forEach((proposal) => { signalFor(proposal.client_id).proposalPending = true; });
  invoices.filter((invoice) => invoice.status === "sent")
    .forEach((invoice) => { signalFor(invoice.client_id).balanceDue = true; });
  previewsAwaitingApproval.forEach((preview) => {
    const project = preview.client_project_id ? projectById[preview.client_project_id] : undefined;
    if (project) signalFor(project.client_id).previewAwaitingApproval = true;
  });

  return { proposals, invoices, projects, previewsAwaitingApproval, clientNames, signals };
}

export function projectMap(projects: ProjectRollup[]) {
  return Object.fromEntries(projects.map((project) => [project.id, project]));
}

export function formatMoney(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
}