// Calendar arithmetic, which is where a page like this goes wrong without
// ever throwing. A week that starts on Sunday, a month grid with a hole in
// it, an event placed by UTC hours on a schedule drawn in local time —
// each of those renders a complete, confident, wrong calendar.

import { describe, it, expect } from "vitest";
import {
  addDays, attendeeNames, dayLayout, durationLabel, eventsOn, initials,
  cleanLocation, liveNow, railFocus, monthCells, nowOffset, rangeLabel, recentEvents, sameDay,
  startOfDay, startOfWeek, tintFor, upNext, type CalendarEvent,
} from "@/lib/calendarEvents";

/** A local-time instant, as the database would store it. Built from local
 *  parts on purpose: these tests must pass in any timezone, and a literal
 *  "2026-12-28T19:30:00Z" lands on a different day either side of UTC. */
const at = (y: number, m: number, d: number, h = 0, mi = 0) =>
  new Date(y, m - 1, d, h, mi, 0, 0).toISOString();

let seq = 0;
const ev = (over: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: `e${++seq}`,
  provider: "zoho_calendar",
  title: "A meeting",
  description: null,
  location: null,
  join_url: null,
  starts_at: null,
  ends_at: null,
  all_day: false,
  organizer_name: null,
  organizer_email: null,
  attendees: [],
  client_id: null,
  ...over,
});

describe("day and week boundaries", () => {
  it("startOfDay strips the clock without moving the date", () => {
    const d = startOfDay(new Date(2026, 11, 28, 23, 59));
    expect(d.getDate()).toBe(28);
    expect(d.getHours()).toBe(0);
  });

  it("startOfWeek is Monday, for every day of that week", () => {
    // Sunday is getDay() === 0, which is the off-by-one this guards: a
    // naive -getDay() sends Sunday back six days to the previous Monday.
    for (let i = 0; i < 7; i++) {
      const day = addDays(new Date(2026, 11, 28), i); // Mon 28 Dec 2026
      const mon = startOfWeek(day);
      expect(mon.getDay()).toBe(1);
      expect(mon.getDate()).toBe(28);
    }
    // And the Sunday that closes it belongs to the week that opened it.
    const sun = new Date(2027, 0, 3);
    expect(sun.getDay()).toBe(0);
    expect(startOfWeek(sun).getDate()).toBe(28);
  });

  it("sameDay compares the date, not the instant", () => {
    expect(sameDay(new Date(2026, 11, 28, 1), new Date(2026, 11, 28, 23))).toBe(true);
    expect(sameDay(new Date(2026, 11, 28, 23), new Date(2026, 11, 29, 0))).toBe(false);
  });
});

describe("monthCells", () => {
  it("is always six Monday-led weeks with no holes", () => {
    for (const month of [0, 1, 5, 11]) {
      const cells = monthCells(new Date(2027, month, 15));
      expect(cells).toHaveLength(42);
      expect(cells[0].getDay()).toBe(1);
      // Consecutive, which is what stops a grid rendering 30 then 1.
      for (let i = 1; i < cells.length; i++) {
        expect(cells[i].getTime() - cells[i - 1].getTime()).toBeGreaterThan(0);
      }
      expect(cells.some((c) => c.getMonth() === month && c.getDate() === 1)).toBe(true);
    }
  });

  it("includes the tail of the previous month rather than blank cells", () => {
    // 1 Jan 2027 is a Friday, so the grid opens on 28 December.
    const cells = monthCells(new Date(2027, 0, 1));
    expect(cells[0].getMonth()).toBe(11);
    expect(cells[0].getDate()).toBe(28);
  });
});

describe("eventsOn", () => {
  const list = [
    ev({ starts_at: at(2026, 12, 28, 14, 0) }),
    ev({ starts_at: at(2026, 12, 28, 9, 30) }),
    ev({ starts_at: at(2026, 12, 28, 0, 0), all_day: true, title: "Holiday" }),
    ev({ starts_at: at(2026, 12, 29, 9, 0) }),
  ];

  it("keeps only that local day, all-day first then by clock", () => {
    const day = eventsOn(list, new Date(2026, 11, 28));
    expect(day).toHaveLength(3);
    expect(day[0].title).toBe("Holiday");
    expect(day[1].starts_at).toBe(at(2026, 12, 28, 9, 30));
    expect(day[2].starts_at).toBe(at(2026, 12, 28, 14, 0));
  });

  it("drops events with no start rather than putting them on today", () => {
    expect(eventsOn([ev({ starts_at: null })], new Date(2026, 11, 28))).toHaveLength(0);
  });
});

describe("liveNow", () => {
  const now = new Date(2026, 11, 28, 19, 45);

  it("finds the meeting that has started and not ended", () => {
    const live = ev({ starts_at: at(2026, 12, 28, 19, 30), ends_at: at(2026, 12, 28, 20, 30) });
    const done = ev({ starts_at: at(2026, 12, 28, 18, 0), ends_at: at(2026, 12, 28, 19, 0) });
    expect(liveNow([done, live], now)?.id).toBe(live.id);
  });

  it("ignores all-day events", () => {
    // Christmas Day is not a meeting with a Join button, and treating it
    // as live would hold a red hero at the top of the page all day.
    const holiday = ev({ all_day: true, starts_at: at(2026, 12, 28, 0, 0), ends_at: at(2026, 12, 29, 0, 0) });
    expect(liveNow([holiday], now)).toBeNull();
  });

  it("is null at the exact moment a meeting ends", () => {
    const over = ev({ starts_at: at(2026, 12, 28, 19, 0), ends_at: at(2026, 12, 28, 19, 45) });
    expect(liveNow([over], now)).toBeNull();
  });
});

describe("upNext", () => {
  const now = new Date(2026, 11, 28, 10, 0);

  it("is the soonest start still ahead, whatever order the list is in", () => {
    const later = ev({ starts_at: at(2026, 12, 28, 16, 0) });
    const sooner = ev({ starts_at: at(2026, 12, 28, 11, 30) });
    const past = ev({ starts_at: at(2026, 12, 28, 9, 0) });
    expect(upNext([later, past, sooner], now)?.id).toBe(sooner.id);
  });

  it("does not count a meeting already under way", () => {
    const running = ev({ starts_at: at(2026, 12, 28, 9, 45), ends_at: at(2026, 12, 28, 10, 45) });
    expect(upNext([running], now)).toBeNull();
  });
});

describe("railFocus", () => {
  const now = new Date(2026, 11, 28, 10, 0);

  it("prefers the meeting that is running", () => {
    // The card used to offer only "up next", so it vanished at the exact
    // moment it mattered: the meeting starts, it stops being next, and
    // the one control with a Join button on it disappears.
    const live = ev({ starts_at: at(2026, 12, 28, 9, 45), ends_at: at(2026, 12, 28, 10, 45) });
    const later = ev({ starts_at: at(2026, 12, 28, 14, 0) });
    expect(railFocus([later, live], now)).toEqual({ event: live, live: true });
  });

  it("falls back to the next one", () => {
    const later = ev({ starts_at: at(2026, 12, 28, 14, 0) });
    expect(railFocus([later], now)).toEqual({ event: later, live: false });
  });

  it("is null with nothing running and nothing ahead", () => {
    expect(railFocus([ev({ starts_at: at(2026, 12, 28, 8, 0), ends_at: at(2026, 12, 28, 9, 0) })], now))
      .toBeNull();
  });
});

describe("cleanLocation", () => {
  it("strips the join URL invites leave in the location field", () => {
    expect(cleanLocation("info · https://us06web.zoom.us/j/81857321656?pwd=ibFRL9hSObtprWRJ"))
      .toBe("info");
    expect(cleanLocation("https://zoom.us/j/123")).toBeNull();
  });

  it("keeps a real location untouched", () => {
    expect(cleanLocation("Zoom")).toBe("Zoom");
    expect(cleanLocation("  Office, 2nd floor  ")).toBe("Office, 2nd floor");
  });

  it("is null for nothing", () => {
    expect(cleanLocation(null)).toBeNull();
    expect(cleanLocation("   ")).toBeNull();
  });
});

describe("recentEvents", () => {
  const now = new Date(2026, 11, 28, 12, 0);

  it("is what has finished, newest first", () => {
    const old = ev({ starts_at: at(2026, 12, 20, 9, 0), ends_at: at(2026, 12, 20, 10, 0) });
    const recent = ev({ starts_at: at(2026, 12, 27, 9, 0), ends_at: at(2026, 12, 27, 10, 0) });
    const future = ev({ starts_at: at(2026, 12, 29, 9, 0), ends_at: at(2026, 12, 29, 10, 0) });
    const rows = recentEvents([old, future, recent], now);
    expect(rows.map((r) => r.id)).toEqual([recent.id, old.id]);
  });

  it("honours the limit", () => {
    const many = Array.from({ length: 9 }, (_, i) =>
      ev({ starts_at: at(2026, 12, 10 + i, 9, 0), ends_at: at(2026, 12, 10 + i, 10, 0) }));
    expect(recentEvents(many, now, 4)).toHaveLength(4);
  });
});

describe("dayLayout", () => {
  const day = new Date(2026, 11, 28);

  it("places an event by its local clock within the drawn window", () => {
    // 7am–8pm drawn, so 14 hours. A 1pm start is 6 hours in: 6/14.
    const slot = dayLayout([ev({
      starts_at: at(2026, 12, 28, 13, 0), ends_at: at(2026, 12, 28, 14, 0),
    })], day, 7, 20)[0];
    expect(slot.top).toBeCloseTo((6 * 60 / (14 * 60)) * 100, 4);
    expect(slot.height).toBeCloseTo((60 / (14 * 60)) * 100, 4);
  });

  it("clamps an event that starts before the window instead of dropping it", () => {
    const slot = dayLayout([ev({
      starts_at: at(2026, 12, 28, 5, 0), ends_at: at(2026, 12, 28, 8, 0),
    })], day, 7, 20)[0];
    expect(slot.top).toBe(0);
    expect(slot.height).toBeGreaterThan(0);
  });

  it("leaves out an event entirely outside the window", () => {
    expect(dayLayout([ev({
      starts_at: at(2026, 12, 28, 22, 0), ends_at: at(2026, 12, 28, 23, 0),
    })], day, 7, 20)).toHaveLength(0);
  });

  it("gives a zero-length event a height you can still click", () => {
    const slot = dayLayout([ev({
      starts_at: at(2026, 12, 28, 10, 0), ends_at: at(2026, 12, 28, 10, 0),
    })], day, 7, 20)[0];
    expect(slot.height).toBeGreaterThanOrEqual(3);
  });

  it("skips all-day events — they are not a block on the schedule", () => {
    expect(dayLayout([ev({ all_day: true, starts_at: at(2026, 12, 28, 0, 0) })], day, 7, 20))
      .toHaveLength(0);
  });
});

describe("nowOffset", () => {
  it("is a percentage inside the window", () => {
    expect(nowOffset(new Date(2026, 11, 28, 7, 0), 7, 20)).toBe(0);
    expect(nowOffset(new Date(2026, 11, 28, 14, 0), 7, 20))
      .toBeCloseTo((7 * 60 / (14 * 60)) * 100, 4);
  });

  it("is null before and after it, so no line is drawn", () => {
    expect(nowOffset(new Date(2026, 11, 28, 3, 0), 7, 20)).toBeNull();
    expect(nowOffset(new Date(2026, 11, 28, 23, 30), 7, 20)).toBeNull();
  });
});

describe("labels", () => {
  it("rangeLabel drops the repeated meridiem", () => {
    const label = rangeLabel(ev({
      starts_at: at(2026, 12, 28, 19, 30), ends_at: at(2026, 12, 28, 20, 30),
    }));
    // Locale decides the separator and casing; what is asserted is that
    // the first time lost its suffix and the second kept one.
    expect(label).toMatch(/^7:30 – 8:30/);
    expect(label.slice(5)).not.toContain("7:30");
  });

  it("rangeLabel keeps both when they differ", () => {
    expect(rangeLabel(ev({
      starts_at: at(2026, 12, 28, 11, 30), ends_at: at(2026, 12, 28, 13, 0),
    }))).toMatch(/11:30\s?(AM|am).+1:00/);
  });

  it("rangeLabel says All day rather than a clock", () => {
    expect(rangeLabel(ev({ all_day: true, starts_at: at(2026, 12, 28) }))).toBe("All day");
  });

  it("durationLabel reads in minutes under the hour and hours over it", () => {
    expect(durationLabel(ev({
      starts_at: at(2026, 12, 28, 9, 0), ends_at: at(2026, 12, 28, 9, 42),
    }))).toBe("42 min");
    expect(durationLabel(ev({
      starts_at: at(2026, 12, 28, 9, 0), ends_at: at(2026, 12, 28, 10, 0),
    }))).toBe("1 hr");
    expect(durationLabel(ev({
      starts_at: at(2026, 12, 28, 9, 0), ends_at: at(2026, 12, 28, 10, 5),
    }))).toBe("1 hr 5 min");
  });

  it("durationLabel is empty rather than wrong when an end is missing", () => {
    expect(durationLabel(ev({ starts_at: at(2026, 12, 28, 9, 0) }))).toBe("");
  });

  it("attendeeNames prefers the name and falls back to the local part", () => {
    expect(attendeeNames(ev({
      attendees: [
        { name: "Dr. Khadra Kahin", email: "k@menovia.test", status: null },
        { name: null, email: "bree@cre8visions.test", status: null },
        { name: "  ", email: null, status: null },
      ],
    }))).toEqual(["Dr. Khadra Kahin", "bree"]);
  });
});

describe("initials and tints", () => {
  it("takes the first and last word", () => {
    expect(initials("Dr. Khadra Kahin")).toBe("DK");
    expect(initials("Bree")).toBe("BR");
    expect(initials("")).toBe("?");
    expect(initials(null)).toBe("?");
  });

  it("gives the same person the same colour every render", () => {
    // A tint picked at random per mount makes the attendee stack flicker
    // on every reload and tells the eye nothing.
    expect(tintFor("Dr. Khadra Kahin")).toBe(tintFor("Dr. Khadra Kahin"));
    expect(tintFor("")).toMatch(/^#/);
  });
});
