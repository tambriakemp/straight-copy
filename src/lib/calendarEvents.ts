// Calendar events on the front end — reading, grouping, and placing them
// on a day.
//
// Everything above the hook is pure and tested. That is not ceremony:
// calendar arithmetic is where this sort of page goes quietly wrong, and
// the failures do not look like failures. A week that starts on Sunday,
// a month grid built from `setDate(0)`, an event placed by UTC hours on a
// schedule drawn in local time — each of those renders a complete,
// confident, wrong calendar. None of them throws.
//
// All day boundaries here are LOCAL. The database stores instants in UTC,
// which is right, but "what is on Tuesday" is a question about the
// viewer's Tuesday, and the two disagree for every evening meeting east
// of UTC and every morning one west of it.

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isMissingRelation } from "@/lib/missingColumn";

export interface EventAttendee {
  name: string | null;
  email: string | null;
  status: string | null;
}

export interface CalendarEvent {
  id: string;
  provider: string;
  title: string | null;
  description: string | null;
  location: string | null;
  join_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  all_day: boolean;
  organizer_name: string | null;
  organizer_email: string | null;
  attendees: EventAttendee[];
  client_id: string | null;
  /** Set by hand on the meeting page. It is what decides where an action
   *  item from the summary lands on the board. */
  client_project_id?: string | null;
}

// ------------------------------------------------------------------ dates

export function startOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}

export function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

/** Monday. The mock's week header reads Mon→Sun and so does Bree's week;
 *  getDay() calls Sunday 0, which is the off-by-one this exists to stop. */
export function startOfWeek(d: Date): Date {
  const out = startOfDay(d);
  const shift = (out.getDay() + 6) % 7;
  return addDays(out, -shift);
}

/** The six-week grid a month view draws: always 42 cells, always starting
 *  on a Monday, with the days either side of the month included so the
 *  grid has no holes. */
export function monthCells(anchor: Date): Date[] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function eventStart(ev: CalendarEvent): Date | null {
  if (!ev.starts_at) return null;
  const t = Date.parse(ev.starts_at);
  return Number.isNaN(t) ? null : new Date(t);
}

export function eventEnd(ev: CalendarEvent): Date | null {
  if (!ev.ends_at) return null;
  const t = Date.parse(ev.ends_at);
  return Number.isNaN(t) ? null : new Date(t);
}

// ------------------------------------------------------------------ slicing

/** Everything on one local day, all-day events first, then by start. */
export function eventsOn(events: CalendarEvent[], day: Date): CalendarEvent[] {
  return events
    .filter((ev) => {
      const s = eventStart(ev);
      return s ? sameDay(s, day) : false;
    })
    .sort((a, b) => {
      if (a.all_day !== b.all_day) return a.all_day ? -1 : 1;
      return (a.starts_at ?? "").localeCompare(b.starts_at ?? "");
    });
}

/** The meeting happening right now, if there is one.
 *
 *  All-day events are excluded deliberately. Christmas Day is not a
 *  meeting with a Join button, and treating it as one would put a red
 *  LIVE hero at the top of the page for twenty-four hours. */
export function liveNow(events: CalendarEvent[], now: Date): CalendarEvent | null {
  for (const ev of events) {
    if (ev.all_day) continue;
    const s = eventStart(ev);
    const e = eventEnd(ev);
    if (s && e && s <= now && e > now) return ev;
  }
  return null;
}

/** The next thing that has not started. */
export function upNext(events: CalendarEvent[], now: Date): CalendarEvent | null {
  let best: CalendarEvent | null = null;
  let bestAt = Infinity;
  for (const ev of events) {
    if (ev.all_day) continue;
    const s = eventStart(ev);
    if (!s || s <= now) continue;
    if (s.getTime() < bestAt) { best = ev; bestAt = s.getTime(); }
  }
  return best;
}

/** What has already finished, newest first. */
export function recentEvents(events: CalendarEvent[], now: Date, limit = 6): CalendarEvent[] {
  return events
    .filter((ev) => {
      if (ev.all_day) return false;
      const e = eventEnd(ev) ?? eventStart(ev);
      return e ? e <= now : false;
    })
    .sort((a, b) => (b.starts_at ?? "").localeCompare(a.starts_at ?? ""))
    .slice(0, limit);
}

/**
 * What the rail's card should show: the meeting running now, else the
 * next one.
 *
 * It only offered "up next" before, which meant the card vanished at the
 * exact moment it mattered most — the meeting starts, it stops being
 * next, and the one control with a Join button on it disappears.
 */
export function railFocus(
  events: CalendarEvent[], now: Date,
): { event: CalendarEvent; live: boolean } | null {
  const live = liveNow(events, now);
  if (live) return { event: live, live: true };
  const next = upNext(events, now);
  return next ? { event: next, live: false } : null;
}

/** A location worth printing.
 *
 *  Calendar invites put the whole join URL in the location field, and a
 *  200-character Zoom link in a one-line subtitle pushes out the things
 *  a person was reading the line for. The link is already a button; this
 *  keeps whatever words were around it. */
export function cleanLocation(value: string | null | undefined): string | null {
  const text = (value ?? "")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\s*[·|,;-]\s*$/g, "")
    .replace(/^\s*[·|,;-]\s*/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return text.length ? text : null;
}

export interface DaySlot {
  event: CalendarEvent;
  /** Percent from the top of the drawn window. */
  top: number;
  /** Percent of the drawn window's height. */
  height: number;
}

/**
 * Where each timed event sits on a day drawn from `startHour` to
 * `endHour` inclusive. Clamped at both ends so a meeting that starts
 * before the window or runs past it still shows, flush to the edge,
 * rather than being positioned off the schedule entirely.
 */
export function dayLayout(
  events: CalendarEvent[], day: Date, startHour: number, endHour: number,
): DaySlot[] {
  const windowMinutes = (endHour - startHour + 1) * 60;
  const out: DaySlot[] = [];
  for (const ev of eventsOn(events, day)) {
    if (ev.all_day) continue;
    const s = eventStart(ev);
    if (!s) continue;
    const e = eventEnd(ev) ?? new Date(s.getTime() + 30 * 60_000);
    const from = s.getHours() * 60 + s.getMinutes() - startHour * 60;
    const to = e.getHours() * 60 + e.getMinutes() - startHour * 60;
    // An event ending at or after midnight reads as minute 0 on the
    // clock; treat it as running to the bottom of the window.
    const end = to <= from ? windowMinutes : to;
    const top = Math.max(0, Math.min(100, (from / windowMinutes) * 100));
    const bottom = Math.max(0, Math.min(100, (end / windowMinutes) * 100));
    if (bottom <= 0 || top >= 100) continue;
    out.push({ event: ev, top, height: Math.max(3.2, bottom - top) });
  }
  return out;
}

/** Where "now" sits in the drawn window, or null when it is outside it. */
export function nowOffset(now: Date, startHour: number, endHour: number): number | null {
  const windowMinutes = (endHour - startHour + 1) * 60;
  const minutes = now.getHours() * 60 + now.getMinutes() - startHour * 60;
  if (minutes < 0 || minutes > windowMinutes) return null;
  return (minutes / windowMinutes) * 100;
}

// ------------------------------------------------------------------ labels

export function timeLabel(value: string | Date | null): string {
  const d = value instanceof Date ? value : value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** "7:30 – 8:30 PM", collapsing the meridiem when both ends share one. */
export function rangeLabel(ev: CalendarEvent): string {
  if (ev.all_day) return "All day";
  const s = eventStart(ev);
  if (!s) return "";
  const e = eventEnd(ev);
  if (!e) return timeLabel(s);
  const a = timeLabel(s);
  const b = timeLabel(e);
  const tail = a.slice(-2);
  return tail && tail === b.slice(-2)
    ? `${a.slice(0, -3)} – ${b}`
    : `${a} – ${b}`;
}

export function durationLabel(ev: CalendarEvent): string {
  const s = eventStart(ev);
  const e = eventEnd(ev);
  if (!s || !e) return "";
  const mins = Math.round((e.getTime() - s.getTime()) / 60_000);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/** Who was on it, as people rather than addresses where we have a name. */
export function attendeeNames(ev: CalendarEvent): string[] {
  return ev.attendees
    .map((a) => a.name?.trim() || a.email?.split("@")[0] || "")
    .filter(Boolean);
}

export function initials(value: string | null | undefined): string {
  const text = (value ?? "").trim();
  if (!text) return "?";
  const words = text.replace(/[^\p{L}\p{N}\s.'-]/gu, " ").split(/[\s.]+/).filter(Boolean);
  if (!words.length) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

// Fixed, so the same person is the same colour every time the page
// renders. A random tint per mount makes an attendee stack flicker on
// every reload and tells the eye nothing.
const TINTS = ["#3B5BFF", "#9B5BFF", "#1F6B3A", "#A8440A", "#2447C0", "#6B2FB8", "#0E7490"];

export function tintFor(key: string | null | undefined): string {
  const text = (key ?? "").trim();
  if (!text) return TINTS[0];
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return TINTS[hash % TINTS.length];
}

// ------------------------------------------------------------------ hook

export interface CalendarEventsState {
  events: CalendarEvent[];
  /** The table is not there yet — the migration has not been run. */
  notMigrated: boolean;
  loading: boolean;
  reload: () => void;
}

interface RawRow extends Omit<CalendarEvent, "attendees"> {
  attendees: unknown;
}

function normalise(row: RawRow): CalendarEvent {
  const raw = Array.isArray(row.attendees) ? row.attendees : [];
  return {
    ...row,
    attendees: raw.map((a) => {
      const o = (a ?? {}) as Record<string, unknown>;
      return {
        name: typeof o.name === "string" ? o.name : null,
        email: typeof o.email === "string" ? o.email : null,
        status: typeof o.status === "string" ? o.status : null,
      };
    }),
  };
}

const COLUMNS = "id, provider, title, description, location, join_url, starts_at, ends_at,"
  + " all_day, organizer_name, organizer_email, attendees, client_id";

/** One meeting, for its own page. */
export function useCalendarEvent(id: string | undefined): {
  event: CalendarEvent | null; notMigrated: boolean; loading: boolean; reload: () => void;
} {
  const [event, setEvent] = useState<CalendarEvent | null>(null);
  const [notMigrated, setNotMigrated] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) { setLoading(false); return; }
    setLoading(true);
    const { data, error } = await (supabase as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (c: string, v: string) => {
            maybeSingle: () => Promise<{
              data: RawRow | null; error: { code?: string; message?: string } | null;
            }>;
          };
        };
      };
    }).from("calendar_events")
      .select(`${COLUMNS}, client_project_id`)
      .eq("id", id)
      .maybeSingle();

    if (isMissingRelation(error)) {
      setNotMigrated(true);
      setEvent(null);
      setLoading(false);
      return;
    }
    setNotMigrated(false);
    setEvent(data ? normalise(data) : null);
    setLoading(false);
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  return { event, notMigrated, loading, reload: () => { void load(); } };
}

/** Events between two instants. The window is the caller's, because the
 *  page asks for a month either side of whatever day it is showing. */
export function useCalendarEvents(from: Date, to: Date): CalendarEventsState {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [notMigrated, setNotMigrated] = useState(false);
  const [loading, setLoading] = useState(true);

  const fromKey = from.toISOString();
  const toKey = to.toISOString();

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          gte: (c: string, v: string) => {
            lt: (c: string, v: string) => {
              order: (c: string, o: { ascending: boolean }) => Promise<{
                data: RawRow[] | null;
                error: { code?: string; message?: string } | null;
              }>;
            };
          };
        };
      };
    }).from("calendar_events")
      .select(COLUMNS)
      .gte("starts_at", fromKey)
      .lt("starts_at", toKey)
      .order("starts_at", { ascending: true });

    if (isMissingRelation(error)) {
      setNotMigrated(true);
      setEvents([]);
      setLoading(false);
      return;
    }
    setNotMigrated(false);
    setEvents((data ?? []).map(normalise));
    setLoading(false);
  }, [fromKey, toKey]);

  useEffect(() => { void load(); }, [load]);

  return { events, notMigrated, loading, reload: () => { void load(); } };
}
