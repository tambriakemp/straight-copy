// The four figures at the top of Today, and the little lines under them.
//
// Pure, because these are numbers Bree makes decisions on. A dashboard
// that is confidently wrong is worse than no dashboard: the card still
// renders, in the right place, in the right colour, with the wrong number
// in it, and nothing ever tells you.
//
// Money is NOT here — @/lib/moneyRollup already owns collectedByMonth,
// bucketInvoices and the paid/chase/scheduled predicates, and the Money
// page is already built on them. A second set would be a second answer.

export interface TaskLike {
  status: string;
  created_at: string;
  completed_at: string | null;
}

function time(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : t;
}

/**
 * Was this task open at instant `at`?
 *
 * The status and the timestamps have to agree, or the headline figure and
 * the end of the sparkline under it print two different numbers for the
 * same thing — which is the single most confusing thing a KPI card can do.
 * So this is the ONE predicate both use:
 *
 *   - complete with a completed_at: closed from that moment.
 *   - complete with NO completed_at: closed throughout. The row says the
 *     work is done and we have no idea when, and guessing "it was open
 *     until now" would draw a cliff on the chart that never happened.
 *   - anything else: open from created_at.
 */
export function isOpenAt(task: TaskLike, at: number): boolean {
  const created = time(task.created_at);
  if (created === null || created > at) return false;
  if (task.status === "complete") {
    const done = time(task.completed_at);
    if (done === null) return false;
    return done > at;
  }
  return true;
}

/** Open tasks right now, by the same rule the series uses. */
export function openTaskCount(tasks: TaskLike[], now = new Date()): number {
  const at = now.getTime();
  return tasks.filter((t) => isOpenAt(t, at)).length;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Open tasks at the end of each of the last `weeks` weeks, oldest first.
 * The final entry is "now", so it equals openTaskCount by construction.
 */
export function openTaskSeries(tasks: TaskLike[], weeks = 8, now = new Date()): number[] {
  const end = now.getTime();
  const out: number[] = [];
  for (let back = weeks - 1; back >= 0; back--) {
    out.push(tasks.filter((t) => isOpenAt(t, end - back * WEEK_MS)).length);
  }
  return out;
}

export type DeltaDirection = "up" | "down" | "flat";

export interface Delta {
  /** Whole percent, absolute. Null when there is nothing to compare to. */
  pct: number | null;
  direction: DeltaDirection;
  /** The raw change, for callers that would rather print units. */
  change: number;
}

/**
 * Last point against the one before it.
 *
 * A move from zero has no percentage — 0 to 4 is not "400% up", it is
 * "4", and printing ∞ or 100% there is a lie in both directions. Those
 * come back with pct null and a direction, so the card can say "+4" and
 * still colour the arrow.
 */
export function deltaOf(series: number[]): Delta {
  if (series.length < 2) return { pct: null, direction: "flat", change: 0 };
  const last = series[series.length - 1];
  const prev = series[series.length - 2];
  const change = last - prev;
  const direction: DeltaDirection = change > 0 ? "up" : change < 0 ? "down" : "flat";
  if (prev === 0) return { pct: null, direction, change };
  return { pct: Math.round(Math.abs(change / prev) * 100), direction, change };
}

/** "+12%" / "−8%" / "+4" when there is no sensible percentage / "" flat. */
export function formatDelta(d: Delta): string {
  if (d.direction === "flat") return "";
  const sign = d.direction === "up" ? "+" : "−";
  if (d.pct === null) return `${sign}${Math.abs(d.change)}`;
  return `${sign}${d.pct}%`;
}

// ------------------------------------------------------------- proposals

export interface ProposalLike {
  sent_at: string | null;
  client_signed_at: string | null;
  declined_at: string | null;
  total_cents: number | null;
}

export interface ProposalsOut {
  count: number;
  cents: number;
}

/**
 * Proposals that are out with a client and have not come back.
 *
 * Sent, and neither signed nor declined. A draft is not out — nobody has
 * seen it — and counting drafts here is how a pipeline figure becomes a
 * measure of how much you have written rather than how much is live.
 */
export function proposalsOut(proposals: ProposalLike[]): ProposalsOut {
  let count = 0;
  let cents = 0;
  for (const p of proposals) {
    if (!p.sent_at) continue;
    if (p.client_signed_at || p.declined_at) continue;
    count++;
    cents += p.total_cents ?? 0;
  }
  return { count, cents };
}

// ------------------------------------------------------------- sparkline

/**
 * A series as an SVG polyline `points` string in a `width` x `height` box.
 *
 * A flat series sits on the middle line rather than the floor: a run of
 * identical values is not "nothing", and drawing it along the bottom
 * makes a steady month look like a dead one.
 */
export function sparkPoints(series: number[], width = 72, height = 22): string {
  if (series.length === 0) return "";
  if (series.length === 1) return `0,${height / 2} ${width},${height / 2}`;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min;
  const step = width / (series.length - 1);
  return series
    .map((v, i) => {
      const x = i * step;
      // 1px of padding top and bottom so the stroke is not clipped.
      const y = span === 0 ? height / 2 : height - 1 - ((v - min) / span) * (height - 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}
