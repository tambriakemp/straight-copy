// What a Stripe or SureCart charge becomes before it is stored. The amounts
// and the dates here end up in "Collected this year".
import { describe, it, expect } from "vitest";
import { normalizeStripeCharge, normalizeSurecartCharge } from "../../supabase/functions/_shared/payments/normalize";

describe("normalizeStripeCharge", () => {
  const charge = {
    id: "ch_1", amount: 49_900, amount_refunded: 10_000, currency: "USD", paid: true,
    status: "succeeded", livemode: true, created: 1_793_000_000, customer: "cus_1",
    billing_details: { email: "Jo@Example.com", name: "Jo Doe" }, description: "Social plan",
  };

  it("keeps the amount, the refund, the date and who paid", () => {
    expect(normalizeStripeCharge(charge)).toMatchObject({
      provider: "stripe", external_id: "ch_1", amount_cents: 49_900, refunded_cents: 10_000,
      currency: "usd", live_mode: true, paid_at: new Date(1_793_000_000_000).toISOString(),
      customer_ref: "cus_1", customer_email: "jo@example.com", customer_name: "Jo Doe",
    });
  });

  it("ignores a charge that did not succeed", () => {
    expect(normalizeStripeCharge({ ...charge, status: "failed", paid: false })).toBeNull();
    expect(normalizeStripeCharge({ ...charge, status: "pending", paid: false })).toBeNull();
  });
});

describe("normalizeSurecartCharge", () => {
  it("keeps the Stripe charge id and the checkout, which is how duplicates are found", () => {
    expect(normalizeSurecartCharge({
      id: "sc_1", amount: 250_000, refunded_amount: 0, currency: "usd", live_mode: true,
      external_charge_id: "ch_9", checkout: { id: "co_1" }, created_at: 1_793_000_000,
      customer: { id: "cust_1", email: "a@b.co", first_name: "A", last_name: "B" },
    })).toMatchObject({
      provider: "surecart", external_id: "sc_1", processor_ref: "ch_9", checkout_id: "co_1",
      amount_cents: 250_000, refunded_cents: 0, customer_ref: "cust_1", customer_name: "A B",
    });
  });

  it("treats a fully refunded charge as refunded in full", () => {
    expect(normalizeSurecartCharge({ id: "sc_2", amount: 9_900, fully_refunded: true, refunded_amount: 0 })
      ?.refunded_cents).toBe(9_900);
  });
});
