// Where the calendar provider sends the browser back to.
//
// This page does almost nothing on purpose. It reads the code and the
// state out of the URL and hands both to the calendar-oauth function,
// which is the only place the client secret exists and the only place
// allowed to write a token. Then it goes back to Settings. The user sees
// one line and a spinner.
//
// It never stores anything itself, and it strips the code from the
// address bar as soon as it has sent it — an authorisation code sitting
// in history is a credential sitting in history.

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import {
  PROVIDER_LABEL, providerFromState, redirectUriFor, isZohoRegion, SCOPES,
} from "@/lib/calendarConnections";

export default function CalendarCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [message, setMessage] = useState("Finishing the connection…");
  // React 18 runs effects twice in development, and an authorisation code
  // is single-use: the second exchange would fail and overwrite a good
  // connection with an error.
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const code = params.get("code");
    const state = params.get("state");
    const providerError = params.get("error_description") ?? params.get("error");
    const provider = providerFromState(state);

    const done = (msg: string, ok: boolean) => {
      if (ok) toast.success(msg); else toast.error(msg);
      navigate("/admin/settings?tab=connections", { replace: true });
    };

    if (providerError) { done(providerError, false); return; }
    if (!provider || !code || !state) {
      done("That callback did not carry what it needed. Try connecting again.", false);
      return;
    }

    setMessage(`Finishing the ${PROVIDER_LABEL[provider]} connection…`);

    const storedRegion = localStorage.getItem("cv-zoho-region");
    void supabase.functions.invoke("calendar-oauth", {
      body: {
        provider,
        code,
        state,
        redirect_uri: redirectUriFor(window.location.origin),
        region: isZohoRegion(storedRegion) ? storedRegion : "com",
        // What consent was asked for. Sent rather than restated in the
        // function, so the scope list has exactly one definition.
        scopes: SCOPES[provider],
      },
    }).then(({ data, error }) => {
      const body = data as { error?: string; account_email?: string } | null;
      if (error || body?.error) {
        done(body?.error ?? error?.message ?? "The connection could not be completed.", false);
        return;
      }
      done(
        `${PROVIDER_LABEL[provider]} connected${body?.account_email ? ` as ${body.account_email}` : ""}.`,
        true,
      );
    });
  }, [params, navigate]);

  return (
    <AdminLayout>
      <div className="cv-page" style={{ padding: 40 }}>
        <h1 className="cv-page-title">Connecting</h1>
        <p className="cv-page-sub">{message}</p>
      </div>
    </AdminLayout>
  );
}
