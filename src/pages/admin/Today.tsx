// Today — the dashboard, built to design/dashboard-mock.html.
//
// Everything that used to be on this page is still in the app. The brief,
// the Decide card, the Do list, the calendar and every past brief moved
// WHOLE to /admin/brief; nothing was deleted. The insight strip below the
// cards is the brief's own top line and links straight to it, which is
// the route Bree will actually use — she reads the headline here and goes
// to the brief when it says something she has to act on.
//
// The mock's closing note names the table behind every element, and that
// rule held: four figures, three charts, a table and a feed, each reading
// something real. Where the mock asked for data this database does not
// have, the card says what it IS showing rather than inventing the rest
// — see "Where it came from" below.

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle, CalendarDays, Columns3, DollarSign, Send, Sparkles, TrendingUp,
} from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney, loadAdminOperations, type AdminOperations } from "@/lib/adminOperations";
import { byClient, collectedByMonth, isChase, OTHER_PAYMENTS, type MoneyInvoice } from "@/lib/moneyRollup";
import { useNeedsYouNow } from "@/lib/needsYouNow";
import { useBriefs } from "@/lib/briefs";
import { projectSignal, useProjectDirectory } from "@/lib/projectDirectory";
import {
  areaPaths, collectedByWeek, deltaOf, formatDelta, openTaskCount, openTaskSeries,
  proposalsOut, recentActivity, shortAgo, throughputByWeek,
  type ActivityLike, type Delta, type TaskLike,
} from "@/lib/dashboardKpis";

const DONUT_COLOURS = ["var(--cv-accent)", "#9B5BFF", "#3AB0FF", "#6FD494", "var(--cv-faint)"];

export default function Today() {
  const navigate = useNavigate();
  const [ops, setOps] = useState<AdminOperations | null>(null);
  const [tasks, setTasks] = useState<TaskLike[] | null>(null);
  const [activity, setActivity] = useState<ActivityLike[] | null>(null);
  const [runs, setRuns] = useState(0);
  const { items: needsYouNow } = useNeedsYouNow();
  const { current } = useBriefs();
  const directory = useProjectDirectory();

  useEffect(() => {
    loadAdminOperations().then(setOps).catch((e) => toast.error(e.message || "Failed to load"));

    supabase.from("project_tasks").select("status, created_at, completed_at")
      .then(({ data, error }) => {
        if (error) { toast.error(error.message); return; }
        setTasks((data ?? []) as TaskLike[]);
      });

    supabase.from("activity_events")
      .select("id, kind, title, description, actor, occurred_at")
      .order("occurred_at", { ascending: false }).limit(40)
      .then(({ data, error }) => {
        if (error) { toast.error(error.message); return; }
        setActivity((data ?? []) as ActivityLike[]);
      });

    // What the orb reads. A run that started and has not finished is the
    // only thing that makes it live; a count of ENABLED agents says
    // nothing about whether anything is happening right now.
    supabase.from("agent_runs").select("id").is("finished_at", null)
      .then(({ data }) => setRuns((data ?? []).length));
  }, []);

  const invoices = useMemo(() => (ops?.invoices ?? []) as MoneyInvoice[], [ops]);

  const money = useMemo(() => {
    const months = collectedByMonth(invoices, 6);
    return {
      months,
      weeks: collectedByWeek(invoices, 10),
      thisMonth: months[months.length - 1]?.cents ?? 0,
      outstanding: invoices.filter(isChase).reduce((t, i) => t + i.amount_cents, 0),
      delta: deltaOf(months.map((m) => m.cents)),
    };
  }, [invoices]);

  const work = useMemo(() => {
    const rows = tasks ?? [];
    const series = openTaskSeries(rows, 10);
    return {
      open: openTaskCount(rows),
      series,
      blocked: rows.filter((t) => t.status === "blocked").length,
      delta: deltaOf(series),
      throughput: throughputByWeek(rows, 10),
    };
  }, [tasks]);

  const out = useMemo(() => proposalsOut(ops?.proposals ?? []), [ops]);

  // Who the money came from. The mock asked for a split by SOURCE, which
  // only revenue_entries carries — and every row there has a venture_id,
  // so it is venture money, not agency money. Agency money lives in
  // project_invoices and has no source column at all. By client is the
  // same question answered with a column that exists, and the card's
  // subtitle says which it is rather than letting the title imply the
  // other.
  const mix = useMemo(() => {
    const ids = [...new Set(invoices.map((i) => i.client_id))];
    const rows = byClient(invoices, ids)
      .map((c) => ({ id: c.clientId, name: c.clientId === OTHER_PAYMENTS ? "Other payments" : ops?.clientNames?.[c.clientId] ?? "Unknown", cents: c.paidCents }))
      .filter((c) => c.cents > 0)
      .sort((a, b) => b.cents - a.cents);
    const top = rows.slice(0, 4);
    const rest = rows.slice(4).reduce((t, c) => t + c.cents, 0);
    const slices = rest > 0 ? [...top, { id: "other", name: "Everyone else", cents: rest }] : top;
    return { slices, total: slices.reduce((t, c) => t + c.cents, 0) };
  }, [invoices, ops]);

  const topLine = useMemo(() => {
    const section = current?.sections?.find((s) => s.heading.trim().toLowerCase() === "top line");
    return section?.items?.find((i) => (i.text ?? "").trim().length > 0)?.text ?? null;
  }, [current]);

  const live = directory.rows.filter((r) => !r.archived);
  const feed = recentActivity(activity ?? [], 6);
  const tableRows = [...live]
    .sort((a, b) => b.counts.open - a.counts.open)
    .slice(0, 5);

  return (
    <AdminLayout>
      <div className="cv-dash">
        <main className="cv-dash__main">
          <header className="cv-dash__head">
            <div style={{ minWidth: 0 }}>
              <h1 className="cv-dash__title">Today</h1>
              <p className="cv-dash__sub">
                {new Date().toLocaleDateString(undefined,
                  { weekday: "long", day: "numeric", month: "long" })}
              </p>
            </div>
            {/* The range belongs to THIS page's question, not to the app,
                which is why it is here and not in the app bar. */}
            <button type="button" className="cv-dash__range" onClick={() => navigate("/admin/money")}>
              <CalendarDays size={15} /> Last 30 days
            </button>
          </header>

          <section className="cv-kpis">
            <Kpi
              hero
              icon={<DollarSign size={15} />}
              label="Money this month"
              value={ops ? formatMoney(money.thisMonth) : "—"}
              series={money.months.map((m) => m.cents)}
              delta={money.delta}
              hint={ops ? `${formatMoney(money.outstanding)} still outstanding` : ""}
              onClick={() => navigate("/admin/money")}
            />
            <Kpi
              icon={<AlertTriangle size={15} />}
              label="Needs you today"
              value={needsYouNow ? needsYouNow.length : "—"}
              hint={work.blocked > 0 ? `${work.blocked} blocked` : "Nothing blocked"}
              onClick={() => navigate("/admin/brief")}
            />
            <Kpi
              icon={<Columns3 size={15} />}
              label="Client work in flight"
              value={tasks ? work.open : "—"}
              series={work.series}
              delta={work.delta}
              invert
              hint={`across ${live.length} ${live.length === 1 ? "project" : "projects"}`}
              onClick={() => navigate("/admin/projects")}
            />
            <Kpi
              icon={<TrendingUp size={15} />}
              label="Proposals out"
              value={ops ? formatMoney(out.cents) : "—"}
              hint={`${out.count} ${out.count === 1 ? "proposal" : "proposals"} out`}
              onClick={() => navigate("/admin/proposals")}
            />
          </section>

          {topLine && (
            <button type="button" className="cv-insight" onClick={() => navigate("/admin/brief")}>
              <span className="cv-insight__ico"><Sparkles size={15} /></span>
              <span style={{ minWidth: 0 }}>
                <span className="cv-insight__b">Top line · from this morning's brief</span>
                <span className="cv-insight__p">{topLine}</span>
              </span>
            </button>
          )}

          <section className="cv-row3">
            <DashCard title="Revenue" sub="Collected per week · last 10 weeks">
              {money.weeks.every((w) => w.cents === 0)
                ? <Empty>Nothing collected in the last ten weeks.</Empty>
                : <Area series={money.weeks.map((w) => w.cents)} />}
            </DashCard>

            <DashCard title="Where it came from" sub="By client · paid to date">
              {mix.total === 0 ? <Empty>No payments recorded yet.</Empty> : (
                <>
                  <Donut slices={mix.slices.map((s) => s.cents)} />
                  <div className="cv-legend">
                    {mix.slices.map((s, i) => (
                      <div className="cv-legend__r" key={s.id}>
                        <i className="cv-legend__sw"
                          style={{ background: DONUT_COLOURS[i % DONUT_COLOURS.length] }} />
                        <span className="cv-legend__n">{s.name}</span>
                        <span className="cv-legend__v">{formatMoney(s.cents)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </DashCard>

            <DashCard title="Task throughput" sub="Completed vs opened · per week">
              {work.throughput.every((w) => !w.opened && !w.completed)
                ? <Empty>No tasks opened or completed in ten weeks.</Empty>
                : <Bars data={work.throughput} />}
            </DashCard>
          </section>

          <section className="cv-row2">
            <DashCard title="Clients and projects" sub="Active projects, most open work first"
              more={{ label: "All projects →", to: "/admin/projects" }}>
              {directory.loading ? <Empty>Loading…</Empty>
                : tableRows.length === 0 ? <Empty>No active projects.</Empty> : (
                  <table className="cv-dtable">
                    <thead>
                      <tr>
                        <th style={{ width: "34%" }}>Client</th><th style={{ width: "11%" }}>Tasks</th>
                        <th style={{ width: "14%" }}>Done</th><th style={{ width: "8%" }}>Open</th>
                        <th style={{ width: "13%" }}>Owed</th><th style={{ width: "20%" }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map((r) => {
                        const sig = projectSignal(r);
                        return (
                          <tr key={r.id}
                            onClick={() => navigate(`/admin/clients/${r.clientId}/projects/${r.id}`)}>
                            <td>
                              <div className="cv-dtable__name">{r.clientName}</div>
                              <div className="cv-dtable__sub">{r.name}</div>
                            </td>
                            <td className="cv-dtable__num">{r.counts.done} / {r.counts.total}</td>
                            <td><span className="cv-bar"><i style={{ width: `${r.counts.pct}%` }} /></span></td>
                            <td className="cv-dtable__num">{r.counts.open}</td>
                            <td className="cv-dtable__num">{r.owedCents ? formatMoney(r.owedCents) : "—"}</td>
                            <td><span className={`cv-chip cv-chip--${sig.tone}`}>{sig.label}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
            </DashCard>

            <DashCard title="Recent activity" sub="Across every client">
              {activity === null ? <Empty>Loading…</Empty>
                : feed.length === 0
                  ? <Empty>Nothing recorded yet. Agents and webhooks write here as they work.</Empty>
                  : (
                    <div className="cv-feed">
                      {feed.map((e) => (
                        <div className="cv-feed__i" key={e.id}>
                          <i className="cv-feed__d" style={{ background: dotFor(e.kind) }} />
                          <div style={{ minWidth: 0 }}>
                            <div className="cv-feed__t">
                              <b>{e.title}</b>{e.description ? ` — ${e.description}` : ""}
                            </div>
                            <div className="cv-feed__m">
                              {e.actor ? `${e.actor} · ` : ""}{shortAgo(e.occurred_at)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
            </DashCard>
          </section>
        </main>

        <aside className="cv-rail">
          <div className="cv-orb-wrap">
            <div className={`cv-orb ${runs > 0 ? "cv-orb--live" : ""}`} />
          </div>
          <div className="cv-rail__state">
            {runs > 0
              ? <><i className="cv-dot-live" /> {runs} {runs === 1 ? "run" : "runs"} in flight</>
              : "All agents idle"}
          </div>
          <div>
            <div className="cv-rail__t">Ask your agents</div>
            <p className="cv-rail__p">They can see every client, project, task and invoice.</p>
          </div>
          {[
            "Which invoice should I chase first, and what do I say?",
            "What is actually blocking my projects?",
            "Draft this week's update for my biggest client.",
            "Where did this month's revenue come from?",
          ].map((q) => (
            <button key={q} type="button" className="cv-ask"
              onClick={() => navigate(`/admin/agents?ask=${encodeURIComponent(q)}`)}>
              {q}
            </button>
          ))}
          <button type="button" className="cv-rail__in" onClick={() => navigate("/admin/agents")}>
            <span>Ask anything…</span>
            <span className="cv-rail__send"><Send size={14} /></span>
          </button>
        </aside>
      </div>
    </AdminLayout>
  );
}

// ---------------------------------------------------------------- pieces

function dotFor(kind: string): string {
  const k = (kind ?? "").toLowerCase();
  if (k.includes("payment") || k.includes("paid")) return "var(--cv-tone-green-fg)";
  if (k.includes("block")) return "var(--cv-tone-red-fg)";
  if (k.includes("proposal")) return "var(--cv-tone-amber-fg)";
  if (k.includes("comment") || k.includes("client")) return "var(--cv-tone-violet-fg)";
  if (k.includes("task") || k.includes("agent")) return "var(--cv-accent)";
  return "var(--cv-faint)";
}

function Kpi({
  icon, label, value, series, delta, hint, hero, invert, onClick,
}: {
  icon: React.ReactNode; label: string; value: React.ReactNode;
  series?: number[]; delta?: Delta; hint?: string;
  hero?: boolean; invert?: boolean; onClick?: () => void;
}) {
  const text = delta ? formatDelta(delta) : "";
  // Up is not automatically good: money up and open work up are both up.
  const good = delta ? (invert ? delta.direction === "down" : delta.direction === "up") : false;
  const [line, area] = series && series.length > 1 ? areaPaths(series) : ["", ""];
  return (
    <button type="button" className={`cv-k ${hero ? "cv-k--hero" : ""}`} onClick={onClick}>
      <span className="cv-k__top">
        <span className="cv-k__ico">{icon}</span>
        <span className="cv-k__label">{label}</span>
      </span>
      <span className="cv-k__val">{value}</span>
      {line ? (
        <svg className="cv-spark2" viewBox="0 0 220 34" preserveAspectRatio="none" aria-hidden="true">
          {hero && <path d={area} fill="var(--cv-hero-fill)" />}
          <path d={line} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            stroke={hero ? "var(--cv-hero-ink)" : "var(--cv-accent)"} />
        </svg>
      ) : <span className="cv-spark2" aria-hidden="true" />}
      <span className="cv-k__foot">
        {text && (
          <span className={`cv-delta cv-delta--${good ? "up" : "down"}`}>
            {delta?.direction === "up" ? "▲" : "▼"} {text.replace(/^[+\u2212]/, "")}
          </span>
        )}
        {hint && <span className="cv-k__hint">{hint}</span>}
      </span>
    </button>
  );
}

function DashCard({
  title, sub, more, children,
}: {
  title: string; sub: string;
  more?: { label: string; to: string };
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <section className="cv-card cv-dcard">
      <div className="cv-dcard__h">
        <span className="cv-dcard__t">{title}</span>
        {more && (
          <button type="button" className="cv-dcard__more" onClick={() => navigate(more.to)}>
            {more.label}
          </button>
        )}
      </div>
      <div className="cv-dcard__sub">{sub}</div>
      <div className="cv-dcard__b">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="cv-dcard__empty">{children}</p>;
}

function Area({ series }: { series: number[] }) {
  const [line, area] = areaPaths(series, 320, 110);
  return (
    <svg className="cv-area" viewBox="0 0 320 110" preserveAspectRatio="none" aria-hidden="true">
      <path d={area} fill="var(--cv-area-fill)" />
      <path d={line} fill="none" stroke="var(--cv-accent)" strokeWidth={2}
        strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * A donut from stroke-dasharray on concentric circles — no chart library
 * and no arc maths. Each slice is one circle whose dash is as long as its
 * share of the circumference, offset to start where the last one ended.
 */
function Donut({ slices }: { slices: number[] }) {
  const total = slices.reduce((t, n) => t + n, 0);
  if (total === 0) return null;
  const R = 38;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <svg className="cv-donut" viewBox="0 0 100 100" aria-hidden="true">
      {slices.map((v, i) => {
        const len = (v / total) * C;
        const el = (
          <circle key={i} cx="50" cy="50" r={R} fill="none"
            stroke={DONUT_COLOURS[i % DONUT_COLOURS.length]} strokeWidth="15"
            strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset}
            transform="rotate(-90 50 50)" />
        );
        offset += len;
        return el;
      })}
    </svg>
  );
}

function Bars({ data }: { data: Array<{ label: string; opened: number; completed: number }> }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.opened, d.completed)));
  return (
    <div className="cv-bars" role="img" aria-label="Tasks opened and completed per week">
      {data.map((d) => (
        <div className="cv-bars__w" key={d.label}
          title={`${d.label}: ${d.opened} opened, ${d.completed} completed`}>
          <i className="cv-bars__o" style={{ height: `${(d.opened / max) * 100}%` }} />
          <i className="cv-bars__c" style={{ height: `${(d.completed / max) * 100}%` }} />
        </div>
      ))}
    </div>
  );
}
