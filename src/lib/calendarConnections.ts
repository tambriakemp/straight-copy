// Connecting a calendar — Zoho and Outlook.
//
// The consent URL is built here, pure and tested, because every part of
// it is a thing that fails silently when it is wrong. A bad scope string
// gets you a consent screen that grants nothing. A redirect_uri that does
// not match the one registered with the provider gets you an error page
// AFTER the user has already approved. A missing access_type on Zoho gets
// you a connection that works for exactly one hour and then stops, which
// is the worst of the three because it looks like success.

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isMissingRelation } from "@/lib/missingColumn";

/** Not only calendars any more. The plumbing — consent URL, one-time
 *  state, token exchange, disconnect — is the same for any OAuth provider
 *  this admin holds, and OneDrive is the same Microsoft app registration
 *  as Outlook with a different scope. Renaming the module for that is a
 *  churn of imports across files that are otherwise finished. */
export type CalendarProvider = "zoho_calendar" | "microsoft_calendar" | "microsoft_onedrive";

export type ConnectionStatus = "disconnected" | "pending" | "connected" | "error";

export interface CalendarConnection {
  provider: CalendarProvider;
  account_email: string | null;
  account_label: string | null;
  status: ConnectionStatus;
  scopes: string[];
  connected_at: string | null;
  last_sync_at: string | null;
  last_error: string | null;
}

/**
 * Zoho runs one accounts domain per data centre and they are NOT
 * interchangeable: an account created in the EU cannot authorise against
 * accounts.zoho.com, and the error it returns says "invalid client",
 * which sends you off checking the client id instead. So the region is a
 * setting rather than a constant, defaulting to .com because that is
 * where a US account lives.
 */
export const ZOHO_REGIONS = {
  com: { label: "United States (.com)", host: "accounts.zoho.com" },
  eu: { label: "Europe (.eu)", host: "accounts.zoho.eu" },
  in: { label: "India (.in)", host: "accounts.zoho.in" },
  "com.au": { label: "Australia (.com.au)", host: "accounts.zoho.com.au" },
  jp: { label: "Japan (.jp)", host: "accounts.zoho.jp" },
  ca: { label: "Canada (.ca)", host: "accounts.zohocloud.ca" },
} as const;

export type ZohoRegion = keyof typeof ZOHO_REGIONS;

export function isZohoRegion(value: string | null | undefined): value is ZohoRegion {
  return !!value && Object.prototype.hasOwnProperty.call(ZOHO_REGIONS, value);
}

/** Read access only. Nothing here asks to write to a calendar, because
 *  nothing in the plan writes to one — we read meetings, we do not create
 *  them, and a write scope is a permission to be asked for when some
 *  feature actually needs it. */
export const SCOPES: Record<CalendarProvider, string[]> = {
  zoho_calendar: ["ZohoCalendar.calendar.READ", "ZohoCalendar.event.READ"],
  // offline_access is what makes Microsoft issue a refresh token; without
  // it the connection dies in an hour. User.Read is only there so the
  // callback can name the account it just connected.
  microsoft_calendar: ["offline_access", "Calendars.Read", "User.Read"],
  // Read only, and Files.Read rather than Files.Read.All: this reads
  // Bree's own drive, not her whole tenant's. The knowledge base never
  // writes to OneDrive — that is the rule the whole design rests on.
  microsoft_onedrive: ["offline_access", "Files.Read", "User.Read"],
};

export interface ConsentInput {
  clientId: string;
  redirectUri: string;
  state: string;
  /** Zoho only; ignored for Microsoft. */
  region?: ZohoRegion;
}

/**
 * The URL to send the browser to. Throws rather than returning a
 * half-built URL when something required is missing — a Connect button
 * that opens a broken consent page is harder to diagnose than one that
 * refuses to open.
 */
export function consentUrl(provider: CalendarProvider, input: ConsentInput): string {
  const clientId = input.clientId.trim();
  if (!clientId) throw new Error("No client ID set for this provider yet.");
  if (!input.redirectUri) throw new Error("No redirect URI.");
  if (!input.state) throw new Error("No state value.");

  if (provider === "zoho_calendar") {
    const host = ZOHO_REGIONS[input.region ?? "com"].host;
    const q = new URLSearchParams({
      scope: SCOPES.zoho_calendar.join(","),
      client_id: clientId,
      response_type: "code",
      redirect_uri: input.redirectUri,
      // Both of these, together. access_type alone returns a refresh
      // token on the FIRST consent and silently stops on every later one,
      // so a reconnect after an expiry leaves you with an hour of
      // access and no way to renew it.
      access_type: "offline",
      prompt: "consent",
      state: input.state,
    });
    // Zoho takes its scopes comma-separated, not space-separated like
    // every other provider here. URLSearchParams would encode the commas;
    // Zoho accepts that, so this is left as-is rather than hand-built.
    return `https://${host}/oauth/v2/auth?${q.toString()}`;
  }

  const q = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: input.redirectUri,
    response_mode: "query",
    scope: SCOPES[provider].join(" "),
    state: input.state,
  });
  // "common" rather than a tenant id: Bree's account is a personal
  // outlook.com one, and a tenant-specific endpoint rejects those.
  return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${q.toString()}`;
}

/** Where the provider sends the browser back to. Must match what is
 *  registered with the provider, character for character. */
export function redirectUriFor(origin: string): string {
  return `${origin.replace(/\/$/, "")}/admin/settings/calendar-callback`;
}

/**
 * A one-time value tying a consent redirect to the row that started it,
 * with the provider on the front.
 *
 * The provider has to travel somehow: both calendars come back to the
 * same redirect URI, and neither tells us which one it is. The
 * alternative — a URI per provider — doubles what has to be registered by
 * hand at each console and is twice as much to get a character wrong in.
 * Prefixing the state costs nothing: the database still matches on the
 * WHOLE string, so this is no weaker than a bare random value.
 */
export function newState(provider: CalendarProvider): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  const random = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${provider}:${random}`;
}

/** The provider a callback belongs to, or null if the state is not ours. */
export function providerFromState(state: string | null | undefined): CalendarProvider | null {
  const head = (state ?? "").split(":")[0];
  return head === "zoho_calendar" || head === "microsoft_calendar"
    || head === "microsoft_onedrive" ? head : null;
}

export const PROVIDER_LABEL: Record<CalendarProvider, string> = {
  zoho_calendar: "Zoho Calendar",
  microsoft_calendar: "Outlook Calendar",
  microsoft_onedrive: "OneDrive",
};

export function statusTone(status: ConnectionStatus): "green" | "amber" | "red" | "gray" {
  if (status === "connected") return "green";
  if (status === "pending") return "amber";
  if (status === "error") return "red";
  return "gray";
}

export function statusLabel(status: ConnectionStatus): string {
  if (status === "connected") return "Connected";
  if (status === "pending") return "Waiting for approval";
  if (status === "error") return "Needs attention";
  return "Not connected";
}

// ------------------------------------------------------------------ hook

export interface CalendarConnectionsState {
  rows: CalendarConnection[];
  /** True when the table itself is not there yet — the migration has not
   *  been run. The tab says so instead of showing an error. */
  notMigrated: boolean;
  loading: boolean;
  reload: () => void;
}

const DEFAULTS: CalendarConnection[] = (["zoho_calendar", "microsoft_calendar", "microsoft_onedrive"] as const).map((provider) => ({
  provider,
  account_email: null,
  account_label: PROVIDER_LABEL[provider],
  status: "disconnected",
  scopes: [],
  connected_at: null,
  last_sync_at: null,
  last_error: null,
}));

export function useCalendarConnections(): CalendarConnectionsState {
  const [rows, setRows] = useState<CalendarConnection[]>(DEFAULTS);
  const [notMigrated, setNotMigrated] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase as unknown as {
      from: (t: string) => {
        select: (c: string) => Promise<{ data: CalendarConnection[] | null; error: { code?: string; message?: string } | null }>;
      };
    }).from("oauth_connections")
      .select("provider, account_email, account_label, status, scopes, connected_at, last_sync_at, last_error");

    if (isMissingRelation(error)) {
      // Not an error worth a toast: the page around it works, and the
      // tab's own copy explains that the migration has not been run.
      setNotMigrated(true);
      setRows(DEFAULTS);
      setLoading(false);
      return;
    }
    setNotMigrated(false);
    const byProvider = new Map((data ?? []).map((r) => [r.provider, r]));
    setRows(DEFAULTS.map((d) => byProvider.get(d.provider) ?? d));
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  return { rows, notMigrated, loading, reload: () => { void load(); } };
}
