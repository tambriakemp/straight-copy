// Pulling calendar events in — Zoho and Outlook.
//
// This is the step that stood between a connected calendar and a Meetings
// page with anything on it. The connection proves we may read the
// calendar; nothing until now actually read it.
//
// It has to be a function rather than the browser for the same reason the
// exchange does: the refresh token lives in oauth_tokens, which has no
// admin RLS policy at all, so the browser cannot read it and could not
// call a provider with it even if it wanted to.
//
// The sync is a WINDOW, not a feed. It asks each provider for everything
// between two dates, upserts what comes back, and deletes rows in that
// same window that the provider no longer returns — which is how a
// cancelled meeting disappears instead of sitting on the schedule
// forever. Outside the window nothing is touched, so re-syncing December
// never eats November.
//
// Deliberately no delta tokens. Both providers offer them and both make
// the caller handle a token going stale, a resync-from-scratch path and
// a tombstone format. A window of a few hundred events costs one request
// per calendar and has no state to get wrong, and this is a one-person
// calendar, not a mailbox.

import { createClient } from "npm:@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function serviceClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}
type Db = ReturnType<typeof serviceClient>;

type Provider = "zoho_calendar" | "microsoft_calendar";

const ZOHO_ACCOUNTS: Record<string, string> = {
  com: "accounts.zoho.com",
  eu: "accounts.zoho.eu",
  in: "accounts.zoho.in",
  "com.au": "accounts.zoho.com.au",
  jp: "accounts.zoho.jp",
  ca: "accounts.zohocloud.ca",
};
// The API lives on its own host per data centre, and it is NOT the
// accounts host. Calling the .com API with a token minted in the EU
// returns an authentication error that reads exactly like a bad token.
const ZOHO_API: Record<string, string> = {
  com: "calendar.zoho.com",
  eu: "calendar.zoho.eu",
  in: "calendar.zoho.in",
  "com.au": "calendar.zoho.com.au",
  jp: "calendar.zoho.jp",
  ca: "calendar.zohocloud.ca",
};

interface EventRow {
  provider: Provider;
  external_id: string;
  calendar_id: string | null;
  title: string | null;
  description: string | null;
  location: string | null;
  join_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  all_day: boolean;
  organizer_name: string | null;
  organizer_email: string | null;
  attendees: { name: string | null; email: string | null; status: string | null }[];
  status: string | null;
  synced_at: string;
  updated_at: string;
}

/** What the sync saw, so a run that writes nothing can say why.
 *
 *  This exists because the first version could not. It fetched, found
 *  nothing, wrote nothing and returned ok — and the page showed a
 *  connected calendar with no meetings on it, which is indistinguishable
 *  from a calendar that is genuinely empty. Everything here is a count or
 *  a provider message; none of it is meeting content. */
interface Report {
  calendars: number;
  /** Events the provider handed back, before anything was dropped. */
  raw: number;
  kept: number;
  droppedNoStart: number;
  droppedCancelled: number;
  /** Rows the provider sent more than once, or that two slices both
   *  returned. Counted rather than silently merged, because a large
   *  number here means the slicing is wrong. */
  duplicates: number;
  removed: number;
  /** A date string we could not parse, kept verbatim — a format we have
   *  not seen should be readable off the result, not guessed at. */
  unparsedDate: string | null;
  issues: string[];
}

const newReport = (): Report => ({
  calendars: 0, raw: 0, kept: 0, droppedNoStart: 0, droppedCancelled: 0,
  duplicates: 0, removed: 0, unparsedDate: null, issues: [],
});

// ------------------------------------------------------------------ auth

async function requireAdmin(req: Request, db: Db): Promise<{ userId: string } | Response> {
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
  const token = auth.slice(7).trim();

  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } },
  );
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data?.user) return json({ error: "Unauthorized" }, 401);

  const { data: admin } = await db.from("admin_users")
    .select("id").eq("user_id", data.user.id).maybeSingle();
  if (!admin) return json({ error: "Forbidden" }, 403);
  return { userId: data.user.id };
}

async function secret(db: Db, key: string): Promise<string | null> {
  const { data } = await db.from("app_secrets").select("value").eq("key", key).maybeSingle();
  return (data as { value?: string } | null)?.value ?? null;
}

/** A usable access token for this provider, refreshing first if the one
 *  we hold is spent. Throws with the provider's own words, which are
 *  usually the useful ones. */
async function accessTokenFor(db: Db, provider: Provider, region: string): Promise<string> {
  const { data: rowRaw } = await db.from("oauth_tokens")
    .select("access_token, refresh_token, expires_at").eq("provider", provider).maybeSingle();
  const row = rowRaw as {
    access_token?: string; refresh_token?: string | null; expires_at?: string | null;
  } | null;
  if (!row?.access_token) throw new Error("No stored token — connect the calendar again.");

  // A minute of slack. A token that expires mid-request is a 401 that
  // looks like a permissions problem.
  const spent = !row.expires_at || new Date(row.expires_at).getTime() - Date.now() < 60_000;
  if (!spent) return row.access_token;

  if (!row.refresh_token) {
    throw new Error("The stored token has expired and there is no refresh token. Reconnect the calendar.");
  }

  const clientId = await secret(db, `${provider}_client_id`);
  const clientSecret = await secret(db, `${provider}_client_secret`);
  if (!clientId || !clientSecret) {
    throw new Error("The client ID or secret is not set in Settings → Connections.");
  }

  const url = provider === "zoho_calendar"
    ? `https://${ZOHO_ACCOUNTS[region] ?? ZOHO_ACCOUNTS.com}/oauth/v2/token`
    : "https://login.microsoftonline.com/common/oauth2/v2.0/token";

  const form = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: row.refresh_token,
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  const tok = await res.json() as {
    access_token?: string; refresh_token?: string; expires_in?: number;
    error?: string; error_description?: string;
  };
  if (!tok.access_token) {
    throw new Error(tok.error_description ?? tok.error ?? "The provider would not refresh the token.");
  }

  await db.from("oauth_tokens").update({
    access_token: tok.access_token,
    // Microsoft rotates refresh tokens and Zoho does not. Writing only
    // when one came back keeps Zoho's original rather than nulling it.
    ...(tok.refresh_token ? { refresh_token: tok.refresh_token } : {}),
    expires_at: tok.expires_in ? new Date(Date.now() + tok.expires_in * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  }).eq("provider", provider);

  return tok.access_token;
}

// ------------------------------------------------------------------ parsing

/** A meeting link out of wherever the provider left it.
 *
 *  Only the first URL, and only from a handful of hosts. Grabbing every
 *  link would put a calendar invite's unsubscribe footer on the Join
 *  button, which is worse than no button. */
const MEETING_HOSTS =
  /https?:\/\/[^\s<>"']*(zoom\.us|teams\.microsoft\.com|teams\.live\.com|meet\.google\.com|meet\.zoho\.|meeting\.zoho\.|zoho\.com\/meeting|whereby\.com|webex\.com|gotomeet|gotomeeting)[^\s<>"']*/i;

export function findJoinUrl(...parts: (string | null | undefined)[]): string | null {
  for (const part of parts) {
    if (!part) continue;
    const hit = part.match(MEETING_HOSTS);
    if (hit) return hit[0].replace(/[.,;)\]]+$/, "");
  }
  return null;
}

/**
 * Zoho's own date format: `20261226T193000+0530`, or `20261226` on an
 * all-day event. Date.parse does not accept either, and returns NaN
 * rather than complaining — which lands as a null start and a meeting
 * that never appears on any day.
 */
export function parseZohoDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z|[+-]\d{4})?)?$/);
  if (!m) {
    const loose = Date.parse(value);
    return Number.isNaN(loose) ? null : new Date(loose).toISOString();
  }
  const [, y, mo, d, hh = "00", mm = "00", ss = "00", zone] = m;
  const offset = !zone || zone === "Z" ? "Z" : `${zone.slice(0, 3)}:${zone.slice(3)}`;
  const iso = `${y}-${mo}-${d}T${hh}:${mm}:${ss}${offset}`;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

/** Zoho's range parameter wants its own format too. */
function zohoRange(from: Date, to: Date): string {
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  return JSON.stringify({ start: fmt(from), end: fmt(to) });
}

// Zoho reports attendee response as a number in a string. Left as the
// provider's own word rather than a boolean, because "no reply yet" and
// "said no" are different things to look at before a call.
const ZOHO_STATUS: Record<string, string> = {
  "0": "needsAction", "1": "accepted", "2": "declined", "3": "tentative",
};

// ------------------------------------------------------------------ Zoho

/** How wide a slice to ask Zoho for at once.
 *
 *  Zoho refuses a range much beyond a month on the events endpoint, and
 *  it refuses it with an HTTP error rather than a short answer. The first
 *  version of this asked for a hundred and twenty days in one go, got
 *  turned down, logged a warning nobody reads and reported a clean sync
 *  of zero events — which is a worse failure than crashing, because the
 *  page looked connected and empty. */
const ZOHO_SLICE_DAYS = 28;

function slices(from: Date, to: Date, days: number): [Date, Date][] {
  const out: [Date, Date][] = [];
  let cursor = from;
  while (cursor < to) {
    const next = new Date(Math.min(cursor.getTime() + days * 86_400_000, to.getTime()));
    out.push([cursor, next]);
    cursor = next;
  }
  return out;
}

async function fetchZoho(
  token: string, region: string, from: Date, to: Date, report: Report,
): Promise<EventRow[]> {
  const host = ZOHO_API[region] ?? ZOHO_API.com;
  const headers = { Authorization: `Zoho-oauthtoken ${token}` };

  const calRes = await fetch(`https://${host}/api/v1/calendars`, { headers });
  if (!calRes.ok) {
    throw new Error(`Zoho would not list the calendars (HTTP ${calRes.status}). ${await calRes.text()}`);
  }
  const calBody = await calRes.json() as { calendars?: { uid?: string; name?: string }[] };
  const calendars = calBody.calendars ?? [];
  report.calendars = calendars.length;
  if (!calendars.length) {
    // Not an error from Zoho's point of view, and the single most useful
    // thing to know when the page is empty.
    report.issues.push("Zoho returned no calendars for this account.");
  }

  const now = new Date().toISOString();
  const rows: EventRow[] = [];

  for (const cal of calendars) {
    if (!cal.uid) continue;
    for (const [sliceFrom, sliceTo] of slices(from, to, ZOHO_SLICE_DAYS)) {
      const url = `https://${host}/api/v1/calendars/${encodeURIComponent(cal.uid)}/events`
        + `?range=${encodeURIComponent(zohoRange(sliceFrom, sliceTo))}`;
      const res = await fetch(url, { headers });
      if (!res.ok) {
        // Carried back to the caller rather than only logged. One
        // calendar refusing should not cost us the ones that answer, but
        // it must not look like an empty calendar either.
        const body = (await res.text()).slice(0, 300);
        report.issues.push(
          `${cal.name ?? cal.uid}: HTTP ${res.status} for `
          + `${sliceFrom.toISOString().slice(0, 10)}…${sliceTo.toISOString().slice(0, 10)} ${body}`,
        );
        continue;
      }
      const events = ((await res.json()) as { events?: Record<string, unknown>[] }).events ?? [];
      report.raw += events.length;

      for (const ev of events) {
        const uid = typeof ev.uid === "string" ? ev.uid : null;
        if (!uid) continue;
        const when = (ev.dateandtime ?? {}) as { start?: string; end?: string };
        const description = typeof ev.description === "string" ? ev.description : null;
        const location = typeof ev.location === "string" ? ev.location : null;
        const attendees = Array.isArray(ev.attendees) ? ev.attendees as Record<string, unknown>[] : [];
        const startsAt = parseZohoDate(when.start);
        if (!startsAt && report.unparsedDate === null) {
          // The provider's own string, kept so a format we have not seen
          // can be read off the sync result instead of guessed at.
          report.unparsedDate = typeof when.start === "string" ? when.start : JSON.stringify(ev.dateandtime ?? null);
        }

        rows.push({
          provider: "zoho_calendar",
          // The occurrence, not the series. Zoho hands back the same uid
          // for every instance of a repeating event, and two rows with
          // one key in a single upsert is what Postgres refuses with
          // "ON CONFLICT DO UPDATE command cannot affect row a second
          // time" — the error that ate the first real sync. Keying on
          // the start makes each instance its own row, which is also
          // what a schedule needs: a weekly check-in is eight meetings,
          // not one.
          external_id: startsAt ? `${uid}@${startsAt}` : uid,
          calendar_id: cal.uid,
          title: typeof ev.title === "string" ? ev.title : null,
          description,
          location,
          // Zoho hides the join link in whichever of these the event was
          // made with: a Zoho Meeting lands in conference_data, a Zoom
          // booked through the add-on in conference, and a link somebody
          // typed by hand is in the location or the body. Earlier this
          // read one field named on a guess, which is why a meeting with
          // a perfectly good Zoom link showed no Join button.
          join_url: findJoinUrl(
            typeof ev.conferencelink === "string" ? ev.conferencelink : null,
            typeof ev.url === "string" ? ev.url : null,
            ev.conference_data ? JSON.stringify(ev.conference_data) : null,
            ev.conference ? JSON.stringify(ev.conference) : null,
            location,
            description,
          ),
          starts_at: startsAt,
          ends_at: parseZohoDate(when.end),
          all_day: ev.isallday === true || ev.isallday === "true",
          organizer_name: typeof ev.createdby === "string" ? ev.createdby : null,
          organizer_email: typeof ev.organizer === "string" ? ev.organizer : null,
          attendees: attendees.map((a) => ({
            name: typeof a.dname === "string" ? a.dname : null,
            email: typeof a.email === "string" ? a.email : null,
            status: ZOHO_STATUS[String(a.status ?? "")] ?? null,
          })),
          status: typeof ev.status === "string" ? ev.status : "confirmed",
          synced_at: now,
          updated_at: now,
        });
      }
    }
  }
  return rows;
}

// ------------------------------------------------------------------ Graph

async function fetchGraph(token: string, from: Date, to: Date, report: Report): Promise<EventRow[]> {
  const now = new Date().toISOString();
  const rows: EventRow[] = [];

  // calendarView rather than /events: it expands recurring series into
  // the actual occurrences in the window, which is what a schedule shows.
  // /events returns the series master and nothing you can put on a day.
  let url: string | null = "https://graph.microsoft.com/v1.0/me/calendarView"
    + `?startDateTime=${from.toISOString()}&endDateTime=${to.toISOString()}`
    + "&$top=200&$orderby=start/dateTime"
    + "&$select=id,subject,bodyPreview,start,end,isAllDay,isCancelled,location,onlineMeeting,onlineMeetingUrl,organizer,attendees";

  // Graph pages. Guarded rather than while(true): a malformed nextLink
  // that points back at itself would otherwise spin until the function
  // times out.
  for (let page = 0; url && page < 10; page++) {
    const res: Response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Prefer: 'outlook.timezone="UTC"' },
    });
    if (!res.ok) {
      throw new Error(`Microsoft would not list the events (HTTP ${res.status}). ${await res.text()}`);
    }
    const body = await res.json() as {
      value?: Record<string, unknown>[]; "@odata.nextLink"?: string;
    };

    report.raw += (body.value ?? []).length;
    for (const ev of body.value ?? []) {
      const id = typeof ev.id === "string" ? ev.id : null;
      if (!id) continue;
      const start = (ev.start ?? {}) as { dateTime?: string; timeZone?: string };
      const end = (ev.end ?? {}) as { dateTime?: string; timeZone?: string };
      const loc = (ev.location ?? {}) as { displayName?: string };
      const online = (ev.onlineMeeting ?? {}) as { joinUrl?: string };
      const org = ((ev.organizer ?? {}) as { emailAddress?: { name?: string; address?: string } }).emailAddress ?? {};
      const atts = Array.isArray(ev.attendees) ? ev.attendees as Record<string, unknown>[] : [];
      const preview = typeof ev.bodyPreview === "string" ? ev.bodyPreview : null;

      // Graph hands back a naive local string plus a timeZone field. The
      // Prefer header above pins that to UTC, so appending Z is correct —
      // without it Date.parse reads it as the server's local time.
      const iso = (v?: string) => {
        if (!v) return null;
        const t = Date.parse(/[Zz]|[+-]\d{2}:?\d{2}$/.test(v) ? v : `${v}Z`);
        return Number.isNaN(t) ? null : new Date(t).toISOString();
      };

      rows.push({
        provider: "microsoft_calendar",
        external_id: id,
        calendar_id: null,
        title: typeof ev.subject === "string" ? ev.subject : null,
        description: preview,
        location: typeof loc.displayName === "string" ? loc.displayName : null,
        join_url: online.joinUrl
          ?? (typeof ev.onlineMeetingUrl === "string" ? ev.onlineMeetingUrl : null)
          ?? findJoinUrl(loc.displayName, preview),
        starts_at: iso(start.dateTime),
        ends_at: iso(end.dateTime),
        all_day: ev.isAllDay === true,
        organizer_name: typeof org.name === "string" ? org.name : null,
        organizer_email: typeof org.address === "string" ? org.address : null,
        attendees: atts.map((a) => {
          const em = (a.emailAddress ?? {}) as { name?: string; address?: string };
          const st = (a.status ?? {}) as { response?: string };
          return {
            name: em.name ?? null,
            email: em.address ?? null,
            status: st.response ?? null,
          };
        }),
        status: ev.isCancelled === true ? "cancelled" : "confirmed",
        synced_at: now,
        updated_at: now,
      });
    }

    url = body["@odata.nextLink"] ?? null;
  }
  // Graph has exactly one calendar view, so there is no per-calendar
  // count to report the way Zoho has.
  report.calendars = 1;
  return rows;
}

// ------------------------------------------------------------------ sync

async function syncProvider(
  db: Db, provider: Provider, region: string, from: Date, to: Date,
): Promise<Report & { provider: Provider }> {
  const report = newReport();
  const token = await accessTokenFor(db, provider, region);
  const rows = provider === "zoho_calendar"
    ? await fetchZoho(token, region, from, to, report)
    : await fetchGraph(token, from, to, report);

  // Cancelled events are not written. The provider still returns them for
  // a while, and a meeting that was called off should leave the schedule
  // rather than sit on it greyed out.
  // Deduped on the way in, by the same key the table is unique on.
  //
  // Two routes to a duplicate and the fix is the same for both: an event
  // that straddles the boundary between two 28-day slices comes back in
  // each of them, and a provider is free to repeat itself. Postgres
  // refuses a batch that touches one row twice, and it refuses the WHOLE
  // batch — so one repeated event means no events at all.
  const byKey = new Map<string, EventRow>();
  for (const r of rows) {
    if (r.status === "cancelled") { report.droppedCancelled++; continue; }
    if (!r.starts_at) { report.droppedNoStart++; continue; }
    const key = `${r.provider}:${r.external_id}`;
    if (byKey.has(key)) { report.duplicates++; continue; }
    byKey.set(key, r);
  }
  const keep = [...byKey.values()];
  report.kept = keep.length;

  if (keep.length) {
    const { error } = await db.from("calendar_events")
      .upsert(keep, { onConflict: "provider,external_id" });
    if (error) throw new Error(`Could not store the events: ${error.message}`);
  }

  // Anything in the window we did not just see is gone from the calendar.
  // Scoped to this provider and this window, so Outlook never prunes Zoho
  // and a December sync never touches November.
  //
  // Skipped entirely when a calendar refused mid-run: "the provider did
  // not return it" and "we never got to ask" look identical here, and
  // pruning on the second would delete a month of real meetings because
  // one request timed out.
  if (!report.issues.length) {
    // Never prune a meeting Bree has notes on. calendar_events is a
    // mirror and this delete is how a cancelled invite leaves the
    // schedule — but meeting_notes cascades off it, so without this a
    // meeting removed from the calendar takes its transcript and its
    // summary with it. A stale row on a past day costs nothing; that
    // does not come back.
    const { data: keptRaw } = await db.from("meeting_notes").select("event_id");
    const spared = ((keptRaw ?? []) as { event_id: string }[]).map((r) => r.event_id);

    const seen = keep.map((r) => r.external_id);
    const del = db.from("calendar_events").delete({ count: "exact" })
      .eq("provider", provider)
      .gte("starts_at", from.toISOString())
      .lt("starts_at", to.toISOString());
    // Postgrest's `not in` wants a parenthesised list, and an id with a
    // comma in it would break it — both providers use url-safe ids, and
    // quoting each guards the rest.
    const narrowed = seen.length
      ? del.not("external_id", "in", `(${seen.map((s) => `"${s}"`).join(",")})`)
      : del;
    const { count, error: delErr } = spared.length
      ? await narrowed.not("id", "in", `(${spared.join(",")})`)
      : await narrowed;
    if (delErr) throw new Error(`Could not clear removed events: ${delErr.message}`);
    report.removed = count ?? 0;
  }

  await db.from("oauth_connections").update({
    last_sync_at: new Date().toISOString(),
    // A sync that hit a problem but still wrote some events leaves the
    // problem on the row, because that is the half worth chasing.
    last_error: report.issues.length ? report.issues.join(" · ").slice(0, 500) : null,
    updated_at: new Date().toISOString(),
  }).eq("provider", provider);

  return { provider, ...report };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const db = serviceClient();
  const who = await requireAdmin(req, db);
  if (who instanceof Response) return who;

  let body: { provider?: string; days_back?: number; days_ahead?: number };
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  // Two months back, two months forward by default. Far enough that the
  // month view is populated either side of today, small enough to be one
  // request per calendar.
  const daysBack = Math.min(400, Math.max(1, body.days_back ?? 60));
  const daysAhead = Math.min(400, Math.max(1, body.days_ahead ?? 60));
  const from = new Date(Date.now() - daysBack * 86_400_000);
  const to = new Date(Date.now() + daysAhead * 86_400_000);

  const { data: connRaw } = await db.from("oauth_connections")
    .select("provider, status, region").eq("status", "connected");
  const conns = (connRaw ?? []) as { provider: string; region: string | null }[];

  const wanted = conns.filter((c) =>
    (c.provider === "zoho_calendar" || c.provider === "microsoft_calendar")
    && (!body.provider || body.provider === "all" || body.provider === c.provider));

  if (!wanted.length) {
    return json({
      ok: true, synced: [],
      note: "No connected calendar to sync. Connect one in Settings → Connections.",
    });
  }

  const synced: unknown[] = [];
  const failed: { provider: string; error: string }[] = [];

  for (const conn of wanted) {
    const provider = conn.provider as Provider;
    try {
      synced.push(await syncProvider(db, provider, conn.region ?? "com", from, to));
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      failed.push({ provider, error: message });
      // On the row, so the Connections card can say what went wrong
      // without the page having to have been open when it happened.
      await db.from("oauth_connections").update({
        last_error: message, updated_at: new Date().toISOString(),
      }).eq("provider", provider);
    }
  }

  // 200 even with a failure in it: one provider failing is a result, not
  // a broken request, and the caller needs the half that worked.
  return json({ ok: failed.length === 0, synced, failed });
});
