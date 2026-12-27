// The four figures at the top of Today. Bree makes decisions on these,
// and a dashboard that is confidently wrong is worse than no dashboard —
// the card renders in the right place, in the right colour, with the
// wrong number in it, and nothing ever tells you.

import { describe, it, expect } from "vitest";
import {
  deltaOf,
  formatDelta,
  isOpenAt,
  openTaskCount,
  openTaskSeries,
  proposalsOut,
  sparkPoints,
  type TaskLike,
} from "@/lib/dashboardKpis";

const NOW = new Date("2026-12-27T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString();

const task = (over: Partial<TaskLike> = {}): TaskLike => ({
  status: "in_progress", created_at: ago(30), completed_at: null, ...over,
});

describe("isOpenAt", () => {
  const at = NOW.getTime();

  it("is open when started and not finished", () => {
    expect(isOpenAt(task(), at)).toBe(true);
  });

  it("is closed once completed_at has passed", () => {
    expect(isOpenAt(task({ status: "complete", completed_at: ago(5) }), at)).toBe(false);
  });

  it("was still open before it was completed", () => {
    const t = task({ status: "complete", completed_at: ago(5) });
    expect(isOpenAt(t, NOW.getTime() - 10 * DAY)).toBe(true);
  });

  it("did not exist before it was created", () => {
    expect(isOpenAt(task({ created_at: ago(3) }), NOW.getTime() - 10 * DAY)).toBe(false);
  });

  it("treats complete-with-no-timestamp as closed throughout", () => {
    // The row says the work is done and gives us no idea when. Guessing
    // "open until now" would draw a cliff on the chart that never
    // happened; this is the conservative read.
    const t = task({ status: "complete", completed_at: null });
    expect(isOpenAt(t, at)).toBe(false);
    expect(isOpenAt(t, NOW.getTime() - 100 * DAY)).toBe(false);
  });

  it("counts blocked and needs_review as open — the work is not finished", () => {
    expect(isOpenAt(task({ status: "blocked" }), at)).toBe(true);
    expect(isOpenAt(task({ status: "needs_review" }), at)).toBe(true);
  });

  it("survives an unparseable timestamp rather than throwing", () => {
    expect(isOpenAt(task({ created_at: "not a date" }), at)).toBe(false);
  });
});

describe("openTaskSeries", () => {
  it("ends on the same number the headline prints", () => {
    // The whole reason both go through isOpenAt. A sparkline whose last
    // point disagrees with the big number above it is the single most
    // confusing thing a KPI card can do.
    const rows = [
      task(), task({ status: "blocked" }),
      task({ status: "complete", completed_at: ago(2) }),
      task({ status: "complete", completed_at: null }),
    ];
    const series = openTaskSeries(rows, 8, NOW);
    expect(series[series.length - 1]).toBe(openTaskCount(rows, NOW));
    expect(openTaskCount(rows, NOW)).toBe(2);
  });

  it("returns one point per week, oldest first", () => {
    expect(openTaskSeries([task()], 8, NOW)).toHaveLength(8);
  });

  it("shows work accumulating as tasks are created", () => {
    const rows = [task({ created_at: ago(40) }), task({ created_at: ago(20) }), task({ created_at: ago(1) })];
    const series = openTaskSeries(rows, 8, NOW);
    expect(series[0]).toBeLessThan(series[series.length - 1]);
    expect(series[series.length - 1]).toBe(3);
  });

  it("is all zeroes with no tasks, not empty", () => {
    expect(openTaskSeries([], 4, NOW)).toEqual([0, 0, 0, 0]);
  });
});

describe("deltaOf", () => {
  it("reads the last point against the one before it", () => {
    expect(deltaOf([10, 20])).toEqual({ pct: 100, direction: "up", change: 10 });
    expect(deltaOf([20, 15])).toEqual({ pct: 25, direction: "down", change: -5 });
  });

  it("calls an unchanged figure flat, not 0%", () => {
    expect(deltaOf([7, 7])).toEqual({ pct: 0, direction: "flat", change: 0 });
  });

  it("refuses a percentage when the previous value was zero", () => {
    // 0 to 4 is not "400% up". It is "4".
    const d = deltaOf([0, 4]);
    expect(d.pct).toBeNull();
    expect(d.direction).toBe("up");
    expect(formatDelta(d)).toBe("+4");
  });

  it("has nothing to say about a series of one, or none", () => {
    expect(deltaOf([5]).direction).toBe("flat");
    expect(deltaOf([]).direction).toBe("flat");
  });

  it("formats with a real minus sign and nothing at all when flat", () => {
    expect(formatDelta(deltaOf([10, 20]))).toBe("+100%");
    expect(formatDelta(deltaOf([20, 15]))).toBe("−25%");
    expect(formatDelta(deltaOf([7, 7]))).toBe("");
  });
});

describe("proposalsOut", () => {
  const p = (over: Partial<Parameters<typeof proposalsOut>[0][number]>) => ({
    sent_at: ago(5), client_signed_at: null, declined_at: null, total_cents: 100_000, ...over,
  });

  it("counts only what is sent and still unanswered", () => {
    expect(proposalsOut([
      p({}),
      p({ total_cents: 50_000 }),
      p({ sent_at: null }),                       // a draft — nobody has seen it
      p({ client_signed_at: ago(1) }),            // came back signed
      p({ declined_at: ago(1) }),                 // came back declined
    ])).toEqual({ count: 2, cents: 150_000 });
  });

  it("does not count drafts, which would measure how much you have written", () => {
    expect(proposalsOut([p({ sent_at: null }), p({ sent_at: null })])).toEqual({ count: 0, cents: 0 });
  });

  it("treats a null total as zero rather than NaN", () => {
    expect(proposalsOut([p({ total_cents: null })])).toEqual({ count: 1, cents: 0 });
  });
});

describe("sparkPoints", () => {
  it("draws a flat series down the middle, not along the floor", () => {
    // A steady month is not a dead one.
    const pts = sparkPoints([5, 5, 5], 60, 20).split(" ").map((p) => Number(p.split(",")[1]));
    expect(new Set(pts)).toEqual(new Set([10]));
  });

  it("puts the highest value at the top and the lowest at the bottom", () => {
    const ys = sparkPoints([0, 10], 60, 20).split(" ").map((p) => Number(p.split(",")[1]));
    expect(ys[0]).toBeGreaterThan(ys[1]);
  });

  it("spans the full width", () => {
    const xs = sparkPoints([1, 2, 3], 60, 20).split(" ").map((p) => Number(p.split(",")[0]));
    expect(xs[0]).toBe(0);
    expect(xs[xs.length - 1]).toBe(60);
  });

  it("says nothing about an empty series", () => {
    expect(sparkPoints([])).toBe("");
  });
});

// ------------------------------------------------- throughput & activity

import { recentActivity, shortAgo, throughputByWeek } from "@/lib/dashboardKpis";

describe("throughputByWeek", () => {
  it("keeps empty weeks", () => {
    // A chart that drops them is not a smaller chart, it is a flattering
    // one: three busy weeks over two months become "steady output".
    const out = throughputByWeek([task({ created_at: ago(1) })], 8, NOW);
    expect(out).toHaveLength(8);
    expect(out.filter((w) => w.opened === 0)).toHaveLength(7);
  });

  it("counts a task in the week it was opened and the week it was closed", () => {
    const out = throughputByWeek(
      [task({ status: "complete", created_at: ago(20), completed_at: ago(2) })], 8, NOW);
    const opened = out.findIndex((w) => w.opened === 1);
    const done = out.findIndex((w) => w.completed === 1);
    expect(opened).toBeGreaterThanOrEqual(0);
    expect(done).toBeGreaterThan(opened);
  });

  it("will not invent output for a complete task with no timestamp", () => {
    // Dropping it into the current week would show work that did not
    // happen now.
    const out = throughputByWeek(
      [task({ status: "complete", created_at: ago(3), completed_at: null })], 8, NOW);
    expect(out.reduce((t, w) => t + w.completed, 0)).toBe(0);
    expect(out.reduce((t, w) => t + w.opened, 0)).toBe(1);
  });

  it("ignores anything older than the window", () => {
    const out = throughputByWeek([task({ created_at: ago(400) })], 8, NOW);
    expect(out.reduce((t, w) => t + w.opened, 0)).toBe(0);
  });
});

describe("shortAgo", () => {
  it("counts up through minutes, hours and days", () => {
    expect(shortAgo(new Date(NOW.getTime() - 30 * 1000).toISOString(), NOW)).toBe("just now");
    expect(shortAgo(new Date(NOW.getTime() - 14 * 60000).toISOString(), NOW)).toBe("14m");
    expect(shortAgo(new Date(NOW.getTime() - 3 * 3600_000).toISOString(), NOW)).toBe("3h");
    expect(shortAgo(ago(2), NOW)).toBe("2d");
  });

  it("switches to a real date past a week, not '11d'", () => {
    // A number you have to do arithmetic on to place is not a date.
    expect(shortAgo(ago(11), NOW)).toMatch(/\d/);
    expect(shortAgo(ago(11), NOW)).not.toMatch(/^\d+d$/);
  });

  it("says nothing for an unparseable timestamp", () => {
    expect(shortAgo("nonsense", NOW)).toBe("");
  });
});

describe("recentActivity", () => {
  const ev = (over: Partial<Parameters<typeof recentActivity>[0][number]>) => ({
    id: Math.random().toString(), kind: "task", title: "Something happened",
    description: null, actor: null, occurred_at: ago(1), ...over,
  });

  it("sorts newest first and caps", () => {
    const out = recentActivity(
      [ev({ occurred_at: ago(5) }), ev({ occurred_at: ago(1) }), ev({ occurred_at: ago(3) })], 2);
    expect(out).toHaveLength(2);
    expect(out[0].occurred_at).toBe(ago(1));
    expect(out[1].occurred_at).toBe(ago(3));
  });

  it("drops rows with no title — an empty feed row is worse than a shorter feed", () => {
    expect(recentActivity([ev({ title: "" }), ev({ title: "   " }), ev({})])).toHaveLength(1);
  });

  it("does not mutate the array it was given", () => {
    const rows = [ev({ occurred_at: ago(1) }), ev({ occurred_at: ago(5) })];
    const first = rows[0];
    recentActivity(rows);
    expect(rows[0]).toBe(first);
  });
});
