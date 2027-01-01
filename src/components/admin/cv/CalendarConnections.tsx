// Settings → Connections. One card per calendar.
//
// The order on each card is the order the work actually happens in, which
// is not the order it is tempting to lay out: the redirect URI comes
// FIRST, before the credentials, because it has to be pasted into the
// provider's app registration before a client ID even exists to paste
// back. Putting Connect at the top and the setup underneath produces a
// button that cannot work yet and no clue why.

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, ExternalLink, Link2, Unlink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import SecretRow from "@/components/admin/cv/SecretRow";
import {
  consentUrl, isZohoRegion, newState, PROVIDER_LABEL, redirectUriFor, SCOPES,
  statusLabel, statusTone, useCalendarConnections, ZOHO_REGIONS,
  type CalendarConnection, type CalendarProvider, type ZohoRegion,
} from "@/lib/calendarConnections";

const REGION_KEY = "cv-zoho-region";

const REGISTER_AT: Record<CalendarProvider, { href: string; label: string }> = {
  microsoft_onedrive: {
    href: "https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade",
    label: "Microsoft Entra · App registrations",
  },
  zoho_calendar: { href: "https://api-console.zoho.com/", label: "Zoho API Console" },
  microsoft_calendar: {
    href: "https://entra.microsoft.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade",
    label: "Microsoft Entra app registrations",
  },
};

export default function CalendarConnections() {
  const { rows, notMigrated, loading, reload } = useCalendarConnections();
  const redirectUri = useMemo(() => redirectUriFor(window.location.origin), []);

  return (
    <>
      <section className="cv-card cv-card-pad">
        <div className="cv-card-head"><h2 className="cv-card-title">Calendars</h2></div>
        <p className="cv-card-sub" style={{ marginBottom: 0 }}>
          Connect a calendar and Meetings fills itself in. Read access only — nothing here asks
          for permission to create or change an event, because nothing in the app does.
        </p>
      </section>

      {notMigrated && (
        <section className="cv-card cv-card-pad cv-conn__warn">
          <div className="cv-card-head"><h2 className="cv-card-title">Run the migration first</h2></div>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }}>
            The <code>oauth_connections</code> table does not exist yet, so nothing below can be
            saved. The SQL is in{" "}
            <code>supabase/migrations/20261227140000_oauth_connections.sql</code> — run it, then
            reload this page.
          </p>
        </section>
      )}

      {rows.map((row) => (
        <ProviderCard key={row.provider} row={row} redirectUri={redirectUri}
          disabled={notMigrated || loading} onChanged={reload} />
      ))}
    </>
  );
}

function ProviderCard({
  row, redirectUri, disabled, onChanged,
}: {
  row: CalendarConnection; redirectUri: string; disabled: boolean; onChanged: () => void;
}) {
  const provider = row.provider;
  const [copied, setCopied] = useState(false);
  const [region, setRegion] = useState<ZohoRegion>(() => {
    const stored = localStorage.getItem(REGION_KEY);
    return isZohoRegion(stored) ? stored : "com";
  });
  const [busy, setBusy] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(redirectUri);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const connect = async () => {
    setBusy(true);
    try {
      // The client ID lives in app_secrets, which is where every other
      // key Bree pastes lives. Read at click time rather than held in
      // state: SecretRow owns that value and may have just changed it.
      const { data } = await (supabase as unknown as {
        from: (t: string) => {
          select: (c: string) => { eq: (a: string, b: string) => { maybeSingle: () => Promise<{ data: { value: string } | null }> } };
        };
      }).from("app_secrets").select("value").eq("key", `${provider}_client_id`).maybeSingle();

      const state = newState(provider);
      const url = consentUrl(provider, {
        clientId: data?.value ?? "",
        redirectUri,
        state,
        region,
      });

      // Record the state and go to pending BEFORE leaving, so a callback
      // arriving with a state we never issued can be rejected.
      await (supabase as unknown as {
        from: (t: string) => {
          update: (v: Record<string, unknown>) => { eq: (a: string, b: string) => Promise<{ error: { message: string } | null }> };
        };
      }).from("oauth_connections").update({
        status: "pending",
        oauth_state: state,
        oauth_state_expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
        // Recorded here because this is where they are decided. The card
        // shows what the connection can reach, and a connected row with
        // an empty scope list reads as "connected to nothing".
        scopes: SCOPES[provider],
        last_error: null,
        updated_at: new Date().toISOString(),
      }).eq("provider", provider);

      if (provider === "zoho_calendar") localStorage.setItem(REGION_KEY, region);
      onChanged();
      window.location.href = url;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not start the connection");
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setBusy(true);
    // Through the function, not a row update from here.
    //
    // This used to clear the connection row directly, which looked right
    // and was not: oauth_tokens is service-role-only by design, so the
    // browser cannot delete the refresh token. The card went back to
    // "Disconnected" while a live credential to the calendar stayed in
    // the database. The function revokes it at the provider and deletes
    // our copy before it touches the row.
    const { data, error } = await supabase.functions.invoke("calendar-oauth", {
      body: { provider, action: "disconnect", region },
    });
    const bodyOut = data as { error?: string; note?: string } | null;
    setBusy(false);
    if (error || bodyOut?.error) {
      toast.error(bodyOut?.error ?? error?.message ?? "Could not disconnect.");
      return;
    }
    toast.success(`${PROVIDER_LABEL[provider]} disconnected`, {
      description: bodyOut?.note ?? undefined,
    });
    onChanged();
  };

  const reg = REGISTER_AT[provider];
  const connected = row.status === "connected";

  return (
    <section className="cv-card cv-card-pad">
      <div className="cv-card-head">
        <h2 className="cv-card-title">{PROVIDER_LABEL[provider]}</h2>
        <span className={`cv-chip cv-chip--${statusTone(row.status)}`}>{statusLabel(row.status)}</span>
        {connected && row.account_email && (
          <span className="cv-card-sub">{row.account_email}</span>
        )}
      </div>

      {row.last_error && (
        <p className="cv-conn__err">{row.last_error}</p>
      )}

      {!connected && (
        <ol className="cv-conn__steps">
          <li>
            <b>Register an app</b> at{" "}
            <a href={reg.href} target="_blank" rel="noreferrer">
              {reg.label} <ExternalLink size={12} style={{ verticalAlign: -1 }} />
            </a>
            . Only you can do this — it creates an identity on your account.
            {provider === "zoho_calendar" && " Choose a Server-based Application."}
          </li>
          <li>
            <b>Paste this in as the redirect URI</b>, exactly as it is. A single character out and
            the provider rejects the callback <i>after</i> you have already approved it.
            <span className="cv-conn__uri">
              <code>{redirectUri}</code>
              <button type="button" className="cv-conn__copy" onClick={copy}
                aria-label="Copy the redirect URI">
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </span>
          </li>
          <li>
            <b>Put the client ID and secret below.</b> They are stored the same way every other key
            here is.
          </li>
        </ol>
      )}

      {provider === "zoho_calendar" && !connected && (
        <label className="cv-field" style={{ maxWidth: 340, marginBottom: 14 }}>
          Zoho data centre
          <select className="cv-select" value={region}
            onChange={(e) => isZohoRegion(e.target.value) && setRegion(e.target.value)}>
            {Object.entries(ZOHO_REGIONS).map(([key, v]) => (
              <option key={key} value={key}>{v.label}</option>
            ))}
          </select>
          <span className="cv-field__hint">
            Zoho runs a separate accounts domain per region and they are not interchangeable. The
            wrong one returns "invalid client", which looks like a bad client ID.
          </span>
        </label>
      )}

      {!connected && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
          <SecretRow
            label={`${PROVIDER_LABEL[provider]} client ID`}
            secretKey={`${provider}_client_id`}
            generated={false}
            hint="From the app you registered above. Not secret, but it belongs with the secret."
          />
          <SecretRow
            label={`${PROVIDER_LABEL[provider]} client secret`}
            secretKey={`${provider}_client_secret`}
            generated={false}
            hint="Read by the callback function when it exchanges the code for a token. Never read by this page."
          />
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        {connected ? (
          <button type="button" className="cv-open" style={{ padding: "0 18px" }}
            onClick={disconnect} disabled={busy || disabled}>
            <Unlink size={15} style={{ marginRight: 7 }} /> Disconnect
          </button>
        ) : (
          <button type="button" className="cv-open cv-open--dark" style={{ padding: "0 18px" }}
            onClick={connect} disabled={busy || disabled}>
            <Link2 size={15} style={{ marginRight: 7 }} />
            {busy ? "Opening…" : `Connect ${PROVIDER_LABEL[provider]}`}
          </button>
        )}
        <span className="cv-card-sub">
          {connected && row.last_sync_at
            ? `Last synced ${new Date(row.last_sync_at).toLocaleString()}`
            : `Asks for: ${SCOPES[provider].filter((s) => s !== "offline_access").join(", ")}`}
        </span>
      </div>
    </section>
  );
}
