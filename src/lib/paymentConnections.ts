// Stripe and SureCart, as the Settings → Connections tab and the money
// pages see them. Keys never come back to the browser: connecting sends one
// to the payment-connections function and that is the last this file sees
// of it.
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { ProcessorPayment } from "@/lib/moneyRollup";

export type PaymentProvider = "stripe" | "surecart";

export interface PaymentConnection {
  provider: PaymentProvider;
  status: "disconnected" | "connected" | "error";
  account_label?: string | null;
  live_mode?: boolean | null;
  connected_at?: string | null;
  last_sync_at?: string | null;
  last_error?: string | null;
  payment_count: number;
}

export interface PaymentStatus {
  connections: PaymentConnection[];
  surecart_key_on_file: boolean;
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("payment-connections", { body });
  if (error) {
    let message = error.message;
    if (error instanceof FunctionsHttpError) {
      try { message = (await error.context.json())?.error ?? message; } catch { /* keep the generic one */ }
    }
    throw new Error(message);
  }
  return data as T;
}

export const paymentStatus = () => call<PaymentStatus>({ action: "status" });
export const connectPayments = (provider: PaymentProvider, key?: string) =>
  call<PaymentStatus & { synced: { provider: string; count: number }[] }>({ action: "connect", provider, key });
export const syncPayments = (provider?: PaymentProvider) =>
  call<PaymentStatus & { ok: boolean; errors: { provider: string; error: string }[] }>({ action: "sync", provider });
export const disconnectPayments = (provider: PaymentProvider) =>
  call<PaymentStatus>({ action: "disconnect", provider });

const COLS = "provider, external_id, processor_ref, checkout_id, amount_cents, refunded_cents, status, live_mode, paid_at, customer_name, customer_email, description, client_id";

/** Every stored payment, a page at a time — the API caps one response at 1,000. */
export async function loadProcessorPayments(): Promise<ProcessorPayment[]> {
  const out: ProcessorPayment[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("payment_transactions").select(COLS)
      .order("paid_at", { ascending: false, nullsFirst: false }).order("id")
      .range(from, from + 999);
    if (error) throw error;
    out.push(...((data ?? []) as ProcessorPayment[]));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

const STALE_MS = 30 * 60_000;

/**
 * Pulls payments again when the last pull is over half an hour old.
 * Resolves true when something was refreshed, so the caller knows to
 * reload. Never throws: a failed refresh leaves the stored figures up.
 */
export async function syncPaymentsIfStale(now = Date.now()): Promise<boolean> {
  try {
    const { data } = await supabase.from("payment_connections").select("status, last_sync_at");
    const stale = (data ?? []).some((c) => c.status !== "disconnected"
      && (!c.last_sync_at || now - new Date(c.last_sync_at).getTime() > STALE_MS));
    if (!stale) return false;
    await syncPayments();
    return true;
  } catch {
    return false;
  }
}
