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
