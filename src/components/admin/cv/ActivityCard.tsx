import Card from "./Card";
import { recentActivity, shortAgo, type ActivityLike } from "@/lib/dashboardKpis";

/**
 * What has happened lately, newest first.
 *
 * `activity_events` has been written to for a long time and read by
 * almost nothing — the agents post to it, the webhooks post to it, and
 * until now the only admin surface showing any of it was Portfolio.
 * This is the first place it answers "what changed while I was away",
 * which is the question it was always collecting rows for.
 */
export default function ActivityCard({
  events, loading,
}: { events: ActivityLike[] | null; loading?: boolean }) {
  const rows = recentActivity(events ?? [], 8);

  return (
    <Card className="cv-card-pad">
      <div className="cv-card-head">
        <h2 className="cv-card-title">Recent activity</h2>
      </div>

      {loading ? (
        <p className="cv-card-sub" style={{ margin: 0 }}>Loading…</p>
      ) : rows.length === 0 ? (
        <p className="cv-card-sub" style={{ margin: 0 }}>
          Nothing recorded yet. Agents and webhooks write here as they work.
        </p>
      ) : (
        <ul className="cv-feed">
          {rows.map((e) => (
            <li key={e.id} className="cv-feed__row">
              <span className="cv-feed__dot" aria-hidden="true" />
              <span className="cv-feed__body">
                <span className="cv-feed__title">{e.title}</span>
                {e.description && <span className="cv-feed__desc">{e.description}</span>}
                {e.actor && <span className="cv-feed__actor">{e.actor}</span>}
              </span>
              <time className="cv-feed__when" dateTime={e.occurred_at}>
                {shortAgo(e.occurred_at)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
