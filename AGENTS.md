# Project implementation rules

- Past Work uses CDN asset pointers, an explicit opening order, and a hidden-item list; retain excluded assets so previous published versions keep loading.
- Past Work website captures are full-page images with top-aligned flipbook previews; preserve the entire image in the zoom viewer so lower sections remain accessible.
- Paperclip project task counts permit authenticated admin reads only; writes stay service-role-only because the table is a trusted sync cache, not browser-editable data.
## Stripe and SureCart payments

`payment-connections` copies charges into `payment_transactions`; the money pages count them through
`paymentsAsInvoices` in `src/lib/moneyRollup.ts`, appended to the invoices in `loadAdminOperations`.
All de-duplication (a payment that settled a paid invoice, a SureCart charge also seen in Stripe,
refunds, test mode) lives in that one function — add a new money surface by reading
`loadAdminOperations().invoices`, never `payment_transactions` directly, or it will double count.
Keys are in `payment_credentials` (service role only), not `app_secrets`, so no browser can read one back.
