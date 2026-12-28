// Stripe and SureCart charges, turned into one row shape for
// payment_transactions.
//
// Dependency-free on purpose: the frontend test suite imports this, and an
// `npm:` specifier does not resolve under the app's tsconfig.
//
// One fact carries the de-duplication downstream: a SureCart charge taken
// through Stripe records the Stripe charge id as `external_charge_id`. It is
// kept here as `processor_ref`, so the same payment seen through both
// connections can be recognised as one payment rather than counted twice.

export interface PaymentRow {
  provider: "stripe" | "surecart";
  external_id: string;
  processor_ref: string | null;
  checkout_id: string | null;
  amount_cents: number;
  refunded_cents: number;
  currency: string;
  status: string;
  live_mode: boolean;
  paid_at: string | null;
  customer_ref: string | null;
  customer_email: string | null;
  customer_name: string | null;
  description: string | null;
}

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;
const str = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t : null;
};
const int = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(v) : 0;

/** An id that may arrive bare or as an expanded object. */
const idOf = (v: unknown): string | null => str(v) ?? str(obj(v)?.id);

/** Unix seconds, unix milliseconds or an ISO string → ISO, else null. */
export function toIso(v: unknown): string | null {
  if (typeof v === "number" && Number.isFinite(v) && v > 0) {
    return new Date(v < 1e11 ? v * 1000 : v).toISOString();
  }
  const s = str(v);
  if (!s) return null;
  const d = new Date(/^\d+$/.test(s) ? Number(s) * 1000 : s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Null for anything that is not money actually taken. */
export function normalizeStripeCharge(raw: unknown): PaymentRow | null {
  const c = obj(raw);
  const id = str(c?.id);
  if (!c || !id) return null;
  if (c.paid !== true || c.status !== "succeeded") return null;
  const billing = obj(c.billing_details);
  const customer = obj(c.customer);
  return {
    provider: "stripe",
    external_id: id,
    processor_ref: null,
    checkout_id: null,
    amount_cents: int(c.amount),
    refunded_cents: int(c.amount_refunded),
    currency: (str(c.currency) ?? "usd").toLowerCase(),
    status: "succeeded",
    live_mode: c.livemode !== false,
    paid_at: toIso(c.created),
    customer_ref: idOf(c.customer),
    customer_email: (str(billing?.email) ?? str(c.receipt_email) ?? str(customer?.email))?.toLowerCase() ?? null,
    customer_name: str(billing?.name) ?? str(customer?.name),
    description: str(c.description) ?? str(c.statement_descriptor),
  };
}

/** SureCart only records charges that were captured, so every one counts. */
export function normalizeSurecartCharge(raw: unknown): PaymentRow | null {
  const c = obj(raw);
  const id = str(c?.id);
  if (!c || !id) return null;
  const customer = obj(c.customer);
  const name = str(customer?.name)
    ?? str([str(customer?.first_name), str(customer?.last_name)].filter(Boolean).join(" "));
  return {
    provider: "surecart",
    external_id: id,
    processor_ref: str(c.external_charge_id),
    checkout_id: idOf(c.checkout),
    amount_cents: int(c.amount),
    refunded_cents: c.fully_refunded === true ? int(c.amount) : int(c.refunded_amount),
    currency: (str(c.currency) ?? "usd").toLowerCase(),
    status: "succeeded",
    live_mode: c.live_mode !== false,
    paid_at: toIso(c.created_at),
    customer_ref: idOf(c.customer),
    customer_email: str(customer?.email)?.toLowerCase() ?? null,
    customer_name: name,
    description: null,
  };
}
