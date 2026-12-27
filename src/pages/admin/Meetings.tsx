// Meetings — design/meetings-mock.html.
//
// The layout is the mock's: the day down the right, what is happening now
// and what happened lately down the middle, and a strip of connected
// calendars across the top. What it does NOT have is a calendar: there is
// no meetings table, no events table and no calendar sync in this
// project, so every list on this page is empty and says why rather than
// showing invented rows.
//
// The in-the-meeting view — recording, the transcript, the AI summary
// with its bento of key points — is deliberately not stubbed here. It is
// the half of this page that is entirely downstream of a connection that
// does not exist, and an empty tab strip over an empty transcript would
// be four more things to maintain that show nothing. It lands with the
// first real meeting.

import AdminLayout from "@/components/admin/AdminLayout";
import AwaitingBackend from "@/components/admin/cv/AwaitingBackend";
import { CalendarDays, Plus } from "lucide-react";

const DAY_START = 7;
const DAY_END = 20;

export default function Meetings() {
  const now = new Date();
  const hours = Array.from({ length: DAY_END - DAY_START + 1 }, (_, i) => DAY_START + i);
  // Where "now" sits in the day, so the line is in the right place even
  // with nothing on the schedule. It is the one thing on this page that
  // is true today.
  const minutes = now.getHours() * 60 + now.getMinutes();
  const pct = Math.min(100, Math.max(0,
    ((minutes - DAY_START * 60) / ((DAY_END - DAY_START + 1) * 60)) * 100));
  const inDay = minutes >= DAY_START * 60 && minutes <= (DAY_END + 1) * 60;

  return (
    <AdminLayout>
      <div className="cv-dash">
        <main className="cv-dash__main">
          <header className="cv-dash__head">
            <div style={{ minWidth: 0 }}>
              <h1 className="cv-dash__title">Meetings</h1>
              <p className="cv-dash__sub">
                {now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
                {" · no calendar connected"}
              </p>
            </div>
            <button type="button" className="cv-dash__range" disabled>
              <Plus size={15} /> Connect a calendar
            </button>
          </header>

          <div className="cv-cals">
            <span className="cv-cals__l">Calendars</span>
            <span className="cv-cals__none">None connected</span>
          </div>

          <AwaitingBackend
            what="Every meeting from your calendars in one place — what is happening now, what happened lately, who was on it, and an AI summary with the action items already pulled out and ready for the board."
            steps={[
              {
                title: "Connect a calendar",
                detail: "Google, Outlook or Zoom. The connectors exist on your account; the app has no OAuth flow for them yet.",
                mine: false,
              },
              {
                title: "A place to keep meetings",
                detail: "Two tables — the meeting and its attendees — plus a sync that pulls events and keeps them current.",
                mine: true,
              },
              {
                title: "Recording and transcription",
                detail: "The biggest piece, and the one that decides the rest. Either a bot that joins the call, or an upload you drop in afterwards.",
                mine: true,
              },
              {
                title: "The summary",
                detail: "Once there is a transcript this part is small: an agent already has the tool loop, and the action items go to project_tasks the same way everything else does.",
                mine: true,
              },
            ]}
            note={
              <>Design is settled — see <code>design/meetings-mock.html</code> for the in-the-meeting
              view, the summary bento and the day schedule, all of which this page grows into
              rather than replaces.</>
            }
          />

          <section className="cv-row2" style={{ marginTop: 14 }}>
            <section className="cv-card cv-dcard">
              <div className="cv-dcard__h"><span className="cv-dcard__t">Recent meetings</span></div>
              <div className="cv-dcard__sub">Across every client</div>
              <div className="cv-dcard__b">
                <p className="cv-dcard__empty">Nothing yet — meetings appear here once a calendar is connected.</p>
              </div>
            </section>
            <section className="cv-card cv-dcard">
              <div className="cv-dcard__h"><span className="cv-dcard__t">Action items</span></div>
              <div className="cv-dcard__sub">Pulled from summaries, sent to the board</div>
              <div className="cv-dcard__b">
                <p className="cv-dcard__empty">Nothing yet.</p>
              </div>
            </section>
          </section>
        </main>

        <aside className="cv-rail">
          <div className="cv-rail__t"><CalendarDays size={15} style={{ verticalAlign: -2, marginRight: 7 }} />Today</div>
          <p className="cv-rail__p">
            {now.toLocaleDateString(undefined, { day: "numeric", month: "long" })} · nothing scheduled
          </p>
          <div className="cv-day">
            {hours.map((hr) => (
              <div className="cv-day__h" key={hr}>
                <span className="cv-day__lab">
                  {((hr + 11) % 12) + 1}{hr < 12 ? "am" : "pm"}
                </span>
                <span className="cv-day__line" />
              </div>
            ))}
            {inDay && <div className="cv-day__now" style={{ top: `${pct}%` }} />}
          </div>
        </aside>
      </div>
    </AdminLayout>
  );
}
