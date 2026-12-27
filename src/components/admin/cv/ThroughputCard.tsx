import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Card from "./Card";
import { throughputByWeek, type TaskLike } from "@/lib/dashboardKpis";

/**
 * Opened against completed, per week.
 *
 * The one chart on this page that answers a question the figures above
 * it cannot: "work in flight = 41" tells you the level, this tells you
 * whether it is going up. Two weeks where the lighter bar is taller than
 * the darker one is a backlog growing, and no single number shows that.
 *
 * Recharts rather than hand-rolled SVG here — unlike the sparklines, this
 * needs axes, a legend, a tooltip and responsive width, which is the
 * whole of what the library is for, and it is already in the bundle.
 */
export default function ThroughputCard({
  tasks, loading,
}: { tasks: TaskLike[] | null; loading?: boolean }) {
  const data = throughputByWeek(tasks ?? [], 8);
  const anything = data.some((w) => w.opened > 0 || w.completed > 0);

  return (
    <Card className="cv-card-pad">
      <div className="cv-card-head">
        <h2 className="cv-card-title">Task throughput</h2>
        <span className="cv-card-sub">Last 8 weeks</span>
      </div>

      {loading ? (
        <p className="cv-card-sub" style={{ margin: 0 }}>Loading…</p>
      ) : !anything ? (
        <p className="cv-card-sub" style={{ margin: 0 }}>
          No tasks opened or completed in the last eight weeks.
        </p>
      ) : (
        <div style={{ width: "100%", height: 220 }}>
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--cv-border)" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--cv-faint)" }}
                axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--cv-faint)" }}
                axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ fill: "var(--cv-sunken)" }}
                contentStyle={{
                  background: "var(--cv-card)",
                  border: "1px solid var(--cv-border-strong)",
                  borderRadius: "var(--cv-r-sm)",
                  fontSize: 13,
                  color: "var(--cv-ink)",
                }}
                labelStyle={{ color: "var(--cv-muted)" }}
              />
              <Legend wrapperStyle={{ fontSize: 12, color: "var(--cv-muted)" }} />
              <Bar dataKey="opened" name="Opened" fill="var(--cv-border-strong)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="completed" name="Completed" fill="var(--cv-accent)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
