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

// ------------------------------------------------------------ throughput

export interface ThroughputWeek {
  /** "8 Dec" — the Monday the week starts on. */
  label: string;
  opened: number;
  completed: number;
}

function startOfWeek(d: Date): Date {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  // Monday-based. getDay() is 0 for Sunday, which would otherwise start
  // the week on the day most people think of as ending it.
  const shift = (out.getDay() + 6) % 7;
  out.setDate(out.getDate() - shift);
  return out;
}

/**
 * Tasks opened and completed per week, oldest first.
 *
 * Empty weeks are kept. A chart that drops them is not a smaller chart,
 * it is a different and flattering one — three busy weeks scattered over
 * two months become "three weeks of steady output". Same rule as
 * collectedByMonth in moneyRollup, for the same reason.
 */
export function throughputByWeek(tasks: TaskLike[], weeks = 8, now = new Date()): ThroughputWeek[] {
  const thisWeek = startOfWeek(now);
  const buckets: ThroughputWeek[] = [];
  const index = new Map<number, number>();
  for (let back = weeks - 1; back >= 0; back--) {
    const d = new Date(thisWeek);
    d.setDate(d.getDate() - back * 7);
    index.set(d.getTime(), buckets.length);
    buckets.push({
      label: d.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
      opened: 0,
      completed: 0,
    });
  }
  const slotFor = (iso: string | null): number | undefined => {
    const t = time(iso);
    if (t === null) return undefined;
    return index.get(startOfWeek(new Date(t)).getTime());
  };
  for (const task of tasks) {
    const opened = slotFor(task.created_at);
    if (opened !== undefined) buckets[opened].opened++;
    // Only a real completed_at counts. A task marked complete with no
    // timestamp cannot be placed in a week, and dropping it into the
    // current one would invent output that did not happen now.
    if (task.status === "complete") {
      const done = slotFor(task.completed_at);
      if (done !== undefined) buckets[done].completed++;
    }
  }
  return buckets;
}

// -------------------------------------------------------------- activity

export interface ActivityLike {
  id: string;
  kind: string;
  title: string;
  description: string | null;
  actor: string | null;
  occurred_at: string;
}

/**
 * "just now" / "14m" / "3h" / "2d" / "8 Dec".
 *
 * Short because these sit in a narrow rail beside the thing they date.
 * Anything older than a week gets a real date: "11d ago" is a number you
 * have to do arithmetic on to place.
 */
export function shortAgo(iso: string, now = new Date()): string {
  const t = time(iso);
  if (t === null) return "";
  const mins = Math.floor((now.getTime() - t) / 60000);
  if (mins < 0) return "just now";
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** Newest first, capped. Events with no title are dropped — a feed row
 *  with nothing in it is worse than a shorter feed. */
export function recentActivity(events: ActivityLike[], limit = 8): ActivityLike[] {
  return events
    .filter((e) => (e.title ?? "").trim().length > 0)
    .slice()
    .sort((a, b) => (time(b.occurred_at) ?? 0) - (time(a.occurred_at) ?? 0))
    .slice(0, limit);
}

// ---------------------------------------------------------- weekly money

export interface WeekCents { label: string; cents: number }

export interface PaidLike {
  amount_cents: number;
  status: string;
  paid_at?: string | null;
  voided_at?: string | null;
}

/**
 * Collected per week, oldest first, empty weeks kept.
 *
 * The monthly twin of this lives in moneyRollup and the Money page uses
 * it; the dashboard wants a finer grain over a shorter run, and ten
 * monthly bars would be most of a year. The paid/void rules are the same
 * ones moneyRollup applies, restated here only because this takes a
 * narrower row shape than MoneyInvoice.
 */
export function collectedByWeek(invoices: PaidLike[], weeks = 10, now = new Date()): WeekCents[] {
  const thisWeek = startOfWeek(now);
  const out: WeekCents[] = [];
  const index = new Map<number, number>();
  for (let back = weeks - 1; back >= 0; back--) {
    const d = new Date(thisWeek);
    d.setDate(d.getDate() - back * 7);
    index.set(d.getTime(), out.length);
    out.push({ label: d.toLocaleDateString(undefined, { day: "numeric", month: "short" }), cents: 0 });
  }
  for (const i of invoices) {
    const s = (i.status ?? "").trim().toLowerCase();
    if (s === "void" || s === "voided" || s === "cancelled" || s === "canceled" || i.voided_at) continue;
    if (!i.paid_at) continue;
    const t = time(i.paid_at);
    if (t === null) continue;
    const slot = index.get(startOfWeek(new Date(t)).getTime());
    if (slot !== undefined) out[slot].cents += i.amount_cents ?? 0;
  }
  return out;
}

/**
 * An SVG path pair for a filled area sparkline: [line, area].
 *
 * The area is the line plus two corners down to the baseline, so the two
 * cannot drift apart — drawing them from separate point lists is how a
 * fill ends up a pixel off the stroke it belongs to.
 */
export function areaPaths(series: number[], width = 220, height = 34): [string, string] {
  const pts = sparkPoints(series, width, height);
  if (!pts) return ["", ""];
  const line = "M" + pts.split(" ").join(" L");
  const area = `${line} L${width},${height} L0,${height} Z`;
  return [line, area];
}
