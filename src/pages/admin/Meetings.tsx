// Meetings — design/meetings-mock.html, states 1 and 2.
//
// This page used to be a panel explaining what had to be built. The
// missing piece was never the design: it was that nothing read the
// connected calendar. calendar-sync does now, so the mock's list and its
// Day / Week / Month rail are wired to real events and the explainer is
// gone — a page that tells you about itself is a page with nothing on it.
//
// What is NOT here, deliberately: the in-the-meeting view (states 3 and
// 4) — the transcript, the notes, the summary bento. Every one of those
// is downstream of a recording, and there is no recording. A tab strip
// over an empty transcript is four more things to maintain that show
// nothing. Opening a meeting gives you what the calendar actually knows:
// when, who, where to join.
//
// The honest bit of the old panel survives as one line under the list,
// because "no summaries yet" is a fact about the feature and not an
// excuse for an empty card.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import {
  CalendarDays, ChevronLeft, ChevronRight, ExternalLink, Plus, RefreshCw, Video,
} from "lucide-react";
import { useCalendarConnections, PROVIDER_LABEL } from "@/lib/calendarConnections";
import {
  addDays, attendeeNames, cleanLocation, dayLayout, durationLabel, eventsOn,
  initials, liveNow, monthCells, nowOffset, railFocus, rangeLabel, recentEvents,
  sameDay, startOfDay, startOfWeek, tintFor, timeLabel,
  useCalendarEvents, type CalendarEvent,
} from "@/lib/calendarEvents";

// The WHOLE day, every hour, and the pane scrolls to now.
//
// This was 7am–8pm, twice. The first time it cropped the schedule; the
// second it widened to fit whatever was on the day, which is cleverer and
// still wrong — an empty day drew 7am–8pm, so the one hour you wanted to
// check for a meeting you had just booked at 10:45pm was the hour that
// was not there. A midnight-to-midnight day can hide nothing, and the
// scroll costs less than the rule it replaces.
const DAY_START = 0;
const DAY_END = 23;
type RailView = "day" | "week" | "month";

/** How long ago, in the one unit that matters at that distance. */
function ago(value: string | null): string | null {
  if (!value) return null;
  const ms = Date.now() - Date.parse(value);
  if (Number.isNaN(ms)) return null;
  const mins = Math.round(ms / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.round(hrs / 24)} d ago`;
}

function Avatars({ event }: { event: CalendarEvent }) {
  const names = attendeeNames(event).slice(0, 3);
  if (!names.length) return null;
  return (
    <div className="cv-m__av">
      {names.map((n, i) => (
        <i key={`${n}-${i}`} style={{ background: tintFor(n) }}>{initials(n)}</i>
      ))}
    </div>
  );
}

/** One row in a day or week list — the shape the week and month panes
 *  both use, so a meeting reads the same wherever it is seen. */
function MiniRow({ event, now }: { event: CalendarEvent; now: Date }) {
  const who = attendeeNames(event);
  const live = liveNow([event], now);
  return (
    <Link className="cv-wk__e" to={`/admin/meetings/${event.id}`}>
      <span className="cv-wk__t">{event.all_day ? "All day" : timeLabel(event.starts_at)}</span>
      <div style={{ minWidth: 0 }}>
        {event.all_day
          ? <span className="cv-wk__all">{event.title ?? "Busy"}</span>
          : <div className="cv-wk__n">{event.title ?? "Untitled"}</div>}
        {who.length ? <div className="cv-wk__w">{who.join(", ")}</div> : null}
        {live ? <span className="cv-chip cv-chip--red" style={{ marginTop: 4 }}>Now</span> : null}
      </div>
    </Link>
  );
}

export default function Meetings() {
  // One `now`, taken on mount and ticked every half minute. Calling
  // new Date() in three places gives three answers and a meeting that is
  // live in the hero and finished in the list.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const [view, setView] = useState<RailView>("day");
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [syncing, setSyncing] = useState(false);

  const { rows, loading: connLoading, reload: reloadConns } = useCalendarConnections();
  const connected = rows.filter((r) => r.status === "connected");

  // One window wide enough for the month on screen AND the recent list,
  // so moving the rail a month forward does not empty what is below it.
  // Keyed on the month rather than the day, or every tick of `now` would
  // refetch.
  const monthKey = `${anchor.getFullYear()}-${anchor.getMonth()}`;
  const { from, to } = useMemo(() => {
    const monthStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const gridStart = addDays(startOfWeek(monthStart), -7);
    const today = startOfDay(new Date());
    return {
      from: new Date(Math.min(gridStart.getTime(), addDays(today, -45).getTime())),
      to: new Date(Math.max(addDays(gridStart, 70).getTime(), addDays(today, 45).getTime())),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthKey]);

  const { events, notMigrated, loading, reload } = useCalendarEvents(from, to);

  const live = useMemo(() => liveNow(events, now), [events, now]);
  const focus = useMemo(() => railFocus(events, now), [events, now]);
  const recent = useMemo(() => recentEvents(events, now, 8), [events, now]);
  const today = useMemo(() => eventsOn(events, now), [events, now]);
  const anchorDay = useMemo(() => eventsOn(events, anchor), [events, anchor]);

  const lastSync = connected.map((c) => c.last_sync_at).filter(Boolean).sort().pop() ?? null;

  const sync = useCallback(async (quiet = false) => {
    setSyncing(true);
    const { data, error } = await supabase.functions.invoke("calendar-sync", { body: {} });
    const out = data as {
      error?: string;
      failed?: { provider: string; error: string }[];
      synced?: { calendars: number; raw: number; kept: number; issues: string[] }[];
    } | null;
    setSyncing(false);
    if (error || out?.error) {
      // Quiet on the automatic pass. A failed background sync that shouts
      // every time the page is opened is noise; the strip says when the
      // last good one was, which is the thing worth knowing.
      if (!quiet) toast.error(out?.error ?? error?.message ?? "Could not sync the calendar.");
      return;
    }
    if (out?.failed?.length && !quiet) {
      toast.error(out.failed.map((f) => `${f.provider}: ${f.error}`).join(" · "));
    } else if (!quiet) {
      // Say what came back, including when the answer is nothing. A sync
      // that finds no events and says only "done" is indistinguishable
      // from a calendar that is genuinely empty, which is how the first
      // version of this hid a broken request for a day.
      const r = out?.synced ?? [];
      const kept = r.reduce((a, b) => a + b.kept, 0);
      const issues = r.flatMap((x) => x.issues);
      if (issues.length) {
        toast.error("The calendar answered with a problem", { description: issues.join(" · ") });
      } else {
        toast.success(kept ? `${kept} event${kept === 1 ? "" : "s"} synced` : "Synced — no events found", {
          description: `${r.reduce((a, b) => a + b.calendars, 0)} calendar(s) read`,
        });
      }
    }
    reload();
    reloadConns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload]);

  // One automatic pass when the page opens on a stale calendar. There is
  // no scheduler behind this yet, so without it the only way to see a
  // meeting added this morning is to press a button.
  const [autoDone, setAutoDone] = useState(false);
  useEffect(() => {
    if (autoDone || connLoading || notMigrated || !connected.length) return;
    const stale = !lastSync || Date.now() - Date.parse(lastSync) > 15 * 60_000;
    setAutoDone(true);
    if (stale) void sync(true);
  }, [autoDone, connLoading, notMigrated, connected.length, lastSync, sync]);

  const step = (dir: number) => setAnchor((a) =>
    view === "day" ? addDays(a, dir)
      : view === "week" ? addDays(a, dir * 7)
        : new Date(a.getFullYear(), a.getMonth() + dir, 1));

  const railTitle = view === "day"
    ? anchor.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })
    : view === "week"
      ? `${startOfWeek(anchor).toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${addDays(startOfWeek(anchor), 6).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
      : anchor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const railSub = view === "day"
    ? `${anchorDay.length || "No"} meeting${anchorDay.length === 1 ? "" : "s"}`
    : view === "week"
      ? `${Array.from({ length: 7 }, (_, i) => eventsOn(events, addDays(startOfWeek(anchor), i)).length).reduce((a, b) => a + b, 0)} this week`
      : `${events.filter((e) => { const s = e.starts_at ? new Date(e.starts_at) : null; return s && s.getMonth() === anchor.getMonth() && s.getFullYear() === anchor.getFullYear(); }).length} this month`;

  const slots = dayLayout(events, anchor, DAY_START, DAY_END);
  const nowPct = sameDay(anchor, now) ? nowOffset(now, DAY_START, DAY_END) : null;
  const hours = Array.from({ length: DAY_END - DAY_START + 1 }, (_, i) => DAY_START + i);

  // Open the day where the day is. A schedule that starts at 7am puts
  // the afternoon below the fold, so without this an evening meeting is
  // on the page and out of sight — which looks exactly like not having
  // synced. Only on the first paint of a day, so it never fights a
  // scroll of Bree's own.
  const tlRef = useRef<HTMLDivElement | null>(null);
  const scrolledTo = useRef<string | null>(null);
  useEffect(() => {
    const el = tlRef.current;
    const key = `${view}:${anchor.toDateString()}`;
    if (view !== "day" || !el || scrolledTo.current === key) return;
    scrolledTo.current = key;
    // Now, else the first meeting, else the working morning — never the
    // top, which on a midnight-to-midnight day is six hours of nothing.
    const at = nowPct ?? (slots.length ? slots[0].top : (8 / 24) * 100);
    el.scrollTop = Math.max(0, (at / 100) * el.scrollHeight - el.clientHeight / 2);
  }, [view, anchor, nowPct, slots]);

  const headSub = connLoading
    ? ""
    : !connected.length
      ? " · no calendar connected"
      : live
        ? " · 1 happening now"
        : today.length
          ? ` · ${today.length} today`
          : " · nothing scheduled";

  return (
    <AdminLayout>
      <div className="cv-dash">
        <main className="cv-dash__main">
          <header className="cv-dash__head">
            <div style={{ minWidth: 0 }}>
              <h1 className="cv-dash__title">Meetings</h1>
              <p className="cv-dash__sub">
                {now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
                {headSub}
              </p>
            </div>
            {/* Sync only. Managing calendars lives at the foot of the
                rail, next to the calendars themselves — two buttons for
                the same destination, one of them beside a control that
                does something else entirely, is how you click the wrong
                one. */}
            <div style={{ marginLeft: "auto", display: "flex", gap: 9, flexWrap: "wrap" }}>
              {connected.length ? (
                <button type="button" className="cv-dash__range" onClick={() => void sync()} disabled={syncing}>
                  <RefreshCw size={15} className={syncing ? "cv-spin" : undefined} />
                  {syncing ? "Syncing…" : "Sync now"}
                </button>
              ) : (
                <Link to="/admin/settings?tab=connections" className="cv-dash__range">
                  <Plus size={15} /> Connect a calendar
                </Link>
              )}
            </div>
          </header>

          <div className="cv-cals">
            <span className="cv-cals__l">Calendars</span>
            {connLoading ? null : connected.length === 0 ? (
              <span className="cv-cals__none">None connected</span>
            ) : (
              connected.map((c) => (
                <span key={c.provider} className="cv-chip cv-chip--green">
                  {c.account_label ?? PROVIDER_LABEL[c.provider]}
                  {c.account_email ? ` · ${c.account_email}` : ""}
                </span>
              ))
            )}
            {connected.length ? (
              <span className="cv-cals__sync">
                {lastSync ? `Synced ${ago(lastSync)}` : "Not synced yet"}
              </span>
            ) : null}
          </div>

          {/* The live hero. State 1 of the mock, and the only thing on
              this page that earns the dark card. */}
          {live ? (
            <section className="cv-live">
              <div className="cv-live__top">
                <span className="cv-live__now"><i className="cv-live__dot" />Happening now</span>
                <span className="cv-live__open">{rangeLabel(live)}</span>
              </div>
              <Link className="cv-live__t" to={`/admin/meetings/${live.id}`}>
                {live.title ?? "Untitled meeting"}
              </Link>
              <div className="cv-live__m">
                {attendeeNames(live).join(", ") || live.organizer_name || "No attendees listed"}
                {cleanLocation(live.location) ? ` · ${cleanLocation(live.location)}` : ""}
              </div>
              <div className="cv-live__btns">
                {live.join_url ? (
                  <a className="cv-btn cv-btn--join" href={live.join_url} target="_blank" rel="noreferrer">
                    <Video size={15} /> Join <ExternalLink size={11} style={{ opacity: 0.55 }} />
                  </a>
                ) : null}
                <Link className="cv-btn cv-btn--ghost" to={`/admin/meetings/${live.id}`}>
                  Open meeting
                </Link>
              </div>
            </section>
          ) : null}

          <section className="cv-sec">
            <div className="cv-sec__h">
              <span className="cv-sec__t">Recent meetings</span>
              <span className="cv-sec__r">Across every calendar</span>
            </div>
            <div className="cv-card">
              {notMigrated ? (
                <div className="cv-m__empty">
                  <p>The calendar_events table is not there yet — run the migration and this fills in.</p>
                </div>
              ) : loading ? (
                <div className="cv-m__empty"><p>Loading…</p></div>
              ) : !connected.length ? (
                <div className="cv-m__empty">
                  <p>No calendar connected yet. <Link className="cv-lnk" to="/admin/settings?tab=connections">Connect one</Link> and the last few weeks appear here.</p>
                </div>
              ) : !recent.length ? (
                <div className="cv-m__empty">
                  <p>Nothing in the last few weeks. Meetings appear here once they have finished.</p>
                </div>
              ) : recent.map((ev) => {
                const who = attendeeNames(ev);
                return (
                  <Link className="cv-m" key={ev.id} to={`/admin/meetings/${ev.id}`}>
                    <div className="cv-m__time">
                      {new Date(ev.starts_at!).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      <span>{timeLabel(ev.starts_at)}</span>
                    </div>
                    <Avatars event={ev} />
                    <div className="cv-m__b">
                      <div className="cv-m__t">{ev.title ?? "Untitled meeting"}</div>
                      {/* cleanLocation, not the raw field. Invites put the
                          whole join URL in there, and 200 characters of
                          Zoom link pushes out everything the line was
                          being read for. The link is already a button. */}
                      <div className="cv-m__s">
                        {[durationLabel(ev), who.length ? who.join(", ") : null, cleanLocation(ev.location)]
                          .filter(Boolean).join(" · ") || "No details"}
                      </div>
                    </div>
                    <div className="cv-m__r">
                      {ev.join_url ? (
                        <span className="cv-lnk" aria-hidden>Video</span>
                      ) : null}
                      <span className="cv-lnk">Open →</span>
                    </div>
                  </Link>
                );
              })}
            </div>
            {connected.length && recent.length ? (
              <p className="cv-sec__note">
                No transcripts or summaries yet — nothing records these calls. That is the next
                piece, and it is the one the summary, the action items and the bento in{" "}
                <code>design/meetings-mock.html</code> all wait on.
              </p>
            ) : null}
          </section>
        </main>

        {/* ---------------- the rail: day, week, month ---------------- */}
        <aside className="cv-rail cv-rail--cal">
          <div className="cv-seg2">
            {(["day", "week", "month"] as RailView[]).map((v) => (
              <button
                key={v} type="button"
                className={v === view ? "on" : undefined}
                onClick={() => { setView(v); setAnchor(startOfDay(new Date())); }}
              >
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>

          <div className="cv-rail__d">
            <div style={{ minWidth: 0 }}>
              <div className="cv-rail__dt">{railTitle}</div>
              <div className="cv-rail__ds">{railSub}</div>
            </div>
            <div className="cv-rail__nav">
              <button type="button" aria-label="Previous" onClick={() => step(-1)}><ChevronLeft size={13} /></button>
              <button type="button" aria-label="Next" onClick={() => step(1)}><ChevronRight size={13} /></button>
            </div>
          </div>

          {view === "day" ? (
            <div className="cv-rail__pane">
              {/* The one that is running, else the next one. Offering
                  only "up next" meant the card vanished at the moment it
                  mattered most: the meeting starts, it stops being next,
                  and the one control with a Join button on it disappears. */}
              {focus && sameDay(new Date(focus.event.starts_at!), anchor) ? (
                <div className="cv-upnext">
                  <div className="cv-upnext__l">
                    <i className="cv-live__dot" />
                    {focus.live ? "Happening now" : `Up next · ${timeLabel(focus.event.starts_at)}`}
                  </div>
                  <Link className="cv-upnext__t" to={`/admin/meetings/${focus.event.id}`}>
                    {focus.event.title ?? "Untitled meeting"}
                  </Link>
                  <div className="cv-upnext__m">
                    {rangeLabel(focus.event)}
                    {attendeeNames(focus.event).length ? ` · ${attendeeNames(focus.event).join(", ")}` : ""}
                  </div>
                  <div className="cv-upnext__b">
                    {focus.event.join_url ? (
                      <a className="cv-btn cv-btn--sm cv-btn--w" href={focus.event.join_url}
                         target="_blank" rel="noreferrer">
                        <Video size={14} /> Join
                      </a>
                    ) : null}
                    <Link className="cv-btn cv-btn--sm cv-btn--o" to={`/admin/meetings/${focus.event.id}`}>
                      Open
                    </Link>
                  </div>
                </div>
              ) : null}

              {anchorDay.filter((e) => e.all_day).map((e) => (
                <span className="cv-wk__all" key={e.id}>{e.title ?? "All day"}</span>
              ))}

              <div className="cv-tl" ref={tlRef}>
                <div className="cv-tl__in">
                  {hours.map((hr) => (
                    <div className="cv-tl__r" key={hr}>
                      <span className="cv-tl__h">{((hr + 11) % 12) + 1}{hr < 12 ? "am" : "pm"}</span>
                      <span className="cv-tl__l" />
                    </div>
                  ))}
                  {slots.map(({ event, top, height }) => {
                    const isLive = live?.id === event.id;
                    const past = (event.ends_at ? new Date(event.ends_at) : now) < now;
                    return (
                      <Link
                        key={event.id}
                        to={`/admin/meetings/${event.id}`}
                        className={`cv-ev ${isLive ? "cv-ev--live" : past ? "cv-ev--past" : "cv-ev--next"}`}
                        style={{ top: `${top}%`, height: `${height}%` }}
                        title={`${event.title ?? "Untitled"} · ${rangeLabel(event)}`}
                      >
                        <div className="cv-ev__t">{event.title ?? "Untitled"}</div>
                        <div className="cv-ev__m">{rangeLabel(event)}</div>
                      </Link>
                    );
                  })}
                  {nowPct !== null ? <div className="cv-tl__now" style={{ top: `${nowPct}%` }} /> : null}
                </div>
              </div>
            </div>
          ) : view === "week" ? (
            <div className="cv-rail__pane cv-rail__pane--scroll">
              {Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i)).map((day) => {
                const list = eventsOn(events, day);
                return (
                  <div className="cv-wk__d" key={day.toISOString()}>
                    <div className="cv-wk__h">
                      <b>{day.toLocaleDateString(undefined, { weekday: "short" })}</b>
                      {day.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      {sameDay(day, now) ? <span className="cv-wk__today">Today</span> : null}
                    </div>
                    {list.length
                      ? list.map((e) => <MiniRow key={e.id} event={e} now={now} />)
                      : <div className="cv-wk__free">Free</div>}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="cv-rail__pane cv-rail__pane--scroll">
              <div className="cv-mo__hd">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}
              </div>
              <div className="cv-mo">
                {monthCells(anchor).map((cell) => {
                  const has = eventsOn(events, cell).length > 0;
                  const out = cell.getMonth() !== anchor.getMonth();
                  const on = sameDay(cell, anchor);
                  return (
                    <button
                      type="button"
                      key={cell.toISOString()}
                      className={`cv-mo__c${out ? " cv-mo__c--out" : ""}${on ? " cv-mo__c--on" : ""}`}
                      onClick={() => setAnchor(cell)}
                    >
                      {cell.getDate()}
                      {has ? <span className="cv-mo__dot" /> : null}
                    </button>
                  );
                })}
              </div>
              <div className="cv-mo__sel">
                <div className="cv-mo__seld">
                  <b>{anchor.toLocaleDateString(undefined, { weekday: "short" })}</b>{" "}
                  {anchor.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                </div>
                {anchorDay.length
                  ? anchorDay.map((e) => <MiniRow key={e.id} event={e} now={now} />)
                  : <div className="cv-wk__free">Nothing on this day</div>}
              </div>
            </div>
          )}

          <Link to="/admin/settings?tab=connections" className="cv-rail__add">
            <CalendarDays size={14} /> Add another calendar
          </Link>
        </aside>
      </div>
    </AdminLayout>
  );
}
