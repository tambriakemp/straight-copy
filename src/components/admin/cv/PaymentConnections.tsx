// Settings → Connections → Payments. One card each for Stripe and SureCart.
//
// What connecting does: copies the payments each has taken into the admin,
// where the Money page and Today's money cards count them next to the
// invoices. Read only — nothing here charges, refunds or changes anything
// in either account.
//
// The key is typed once and not shown again. It is not in app_secrets with
// the other keys on purpose: that table can be read back from an admin
// session, and a payments key should not be.
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Link2, RefreshCw, Unlink } from "lucide-react";
import {
  connectPayments, disconnectPayments, paymentStatus, syncPayments,
  type PaymentConnection, type PaymentProvider, type PaymentStatus,
} from "@/lib/paymentConnections";

const NAME: Record<PaymentProvider, string> = { stripe: "Stripe", surecart: "SureCart" };

export default function PaymentConnections() {
  const [status, setStatus] = useState<PaymentStatus | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    paymentStatus().then(setStatus).catch((e) => setFailed(e instanceof Error ? e.message : "Could not load"));
  }, []);

  return (
    <>
      <section className="cv-card cv-card-pad">
        <div className="cv-card-head"><h2 className="cv-card-title">Payments</h2></div>
        <p className="cv-card-sub" style={{ marginBottom: 0 }}>
          Connect Stripe and SureCart and the payments they have taken are counted on the Money
          page and Today's money cards, next to your invoices. Read access only — nothing here
          can charge or refund anyone.
        </p>
      </section>

      {failed && <p className="cv-conn__err">{failed}</p>}

      {(["stripe", "surecart"] as PaymentProvider[]).map((p) => (
        <PaymentCard
          key={p}
          provider={p}
          row={status?.connections.find((c) => c.provider === p) ?? null}
          keyOnFile={p === "surecart" && !!status?.surecart_key_on_file}
          loading={!status}
          onChanged={setStatus}
        />
      ))}
    </>
  );
}

function PaymentCard({
  provider, row, keyOnFile, loading, onChanged,
}: {
  provider: PaymentProvider; row: PaymentConnection | null; keyOnFile: boolean;
  loading: boolean; onChanged: (s: PaymentStatus) => void;
}) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState<null | "connect" | "sync" | "disconnect">(null);
  const name = NAME[provider];
  const state = row?.status ?? "disconnected";
  const connected = state !== "disconnected";

  const act = async (what: "connect" | "sync" | "disconnect") => {
    setBusy(what);
    try {
      if (what === "connect") {
        const out = await connectPayments(provider, key.trim() || undefined);
        setKey("");
        toast.success(`${name} connected — ${out.synced[0]?.count ?? 0} payments brought in`);
        onChanged(out);
      } else if (what === "sync") {
        const out = await syncPayments(provider);
        if (out.errors.length) toast.error(out.errors[0].error); else toast.success(`${name} is up to date`);
        onChanged(out);
      } else {
        if (!confirm(`Disconnect ${name}? Its payments stop counting on the Money page until you connect it again.`)) return;
        onChanged(await disconnectPayments(provider));
        toast.success(`${name} disconnected`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work");
    } finally {
      setBusy(null);
    }
  };

  const needsKey = provider === "stripe" || !keyOnFile;

  return (
    <section className="cv-card cv-card-pad">
      <div className="cv-card-head">
        <h2 className="cv-card-title">{name}</h2>
        <span className={`cv-chip cv-chip--${state === "connected" ? "green" : state === "error" ? "red" : "gray"}`}>
          {state === "connected" ? "Connected" : state === "error" ? "Needs attention" : "Not connected"}
        </span>
        {connected && row?.live_mode === false && <span className="cv-chip cv-chip--amber">Test mode</span>}
        {connected && row?.account_label && <span className="cv-card-sub">{row.account_label}</span>}
      </div>

      {row?.last_error && <p className="cv-conn__err">{row.last_error}</p>}

      {!connected && provider === "stripe" && (
        <ol className="cv-conn__steps">
          <li>
            <b>Create a restricted key</b> in{" "}
            <a href="https://dashboard.stripe.com/apikeys/create" target="_blank" rel="noreferrer">
              Stripe → Developers → API keys <ExternalLink size={12} style={{ verticalAlign: -1 }} />
            </a>
            . Set <b>Charges</b> to <b>Read</b> and leave everything else on None — that is all this needs.
          </li>
          <li><b>Paste it below.</b> It starts with <code>rk_live_</code>. It is stored where no browser can read it back.</li>
        </ol>
      )}

      {!connected && provider === "surecart" && (
        <p style={{ margin: "4px 0 16px", fontSize: 14, color: "var(--cv-body)", lineHeight: 1.6 }}>
          {keyOnFile
            ? "The SureCart key already saved for sending invoices is used — there is nothing to paste."
            : "Paste an API token from SureCart → Settings → Advanced → API tokens."}
        </p>
      )}

      {!connected && needsKey && (
        <label className="cv-field" style={{ maxWidth: 460, marginBottom: 14 }}>
          {provider === "stripe" ? "Stripe restricted key" : "SureCart API token"}
          <input
            className="cv-input" type="password" autoComplete="off" spellCheck={false}
            placeholder={provider === "stripe" ? "rk_live_…" : "paste the token"}
            value={key} onChange={(e) => setKey(e.target.value)}
          />
        </label>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        {connected ? (
          <>
            <button type="button" className="cv-open cv-open--dark" style={{ padding: "0 18px" }}
              onClick={() => act("sync")} disabled={!!busy}>
              <RefreshCw size={15} style={{ marginRight: 7 }} />
              {busy === "sync" ? "Syncing…" : "Sync now"}
            </button>
            <button type="button" className="cv-open" style={{ padding: "0 18px" }}
              onClick={() => act("disconnect")} disabled={!!busy}>
              <Unlink size={15} style={{ marginRight: 7 }} /> Disconnect
            </button>
          </>
        ) : (
          <button type="button" className="cv-open cv-open--dark" style={{ padding: "0 18px" }}
            onClick={() => act("connect")} disabled={!!busy || loading || (needsKey && !key.trim())}>
            <Link2 size={15} style={{ marginRight: 7 }} />
            {busy === "connect" ? "Connecting…" : `Connect ${name}`}
          </button>
        )}
        {connected && (
          <span className="cv-card-sub">
            {row?.payment_count ?? 0} payment{row?.payment_count === 1 ? "" : "s"}
            {row?.last_sync_at ? ` · last synced ${new Date(row.last_sync_at).toLocaleString()}` : ""}
          </span>
        )}
      </div>
    </section>
  );
}
