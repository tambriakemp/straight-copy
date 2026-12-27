// Studio — design/edit-room-mock.html.
//
// Two different jobs share this page, and keeping them apart is the point.
//
// MAKE synthesises a video from a script: the script-to-video skill, three
// approval stops, HeyGen rendering Bree and HyperFrames drawing the
// graphics. That pipeline exists and runs today — in a chat, not here.
//
// CUT edits footage she has already filmed: the thing in the TikTok that
// started this. Nothing in this stack can do it yet. The clips are 4K and
// there are 98 GB of them, so they cannot go up to HeyGen's sandbox the
// way generated clips can, and there is no worker that transcribes, finds
// the cuts and renders a timeline.
//
// They share a queue, a destination and the habit of stopping for Bree
// before anything is spent or posted. They share nothing else, and the
// mock is laid out that way on purpose.

import AdminLayout from "@/components/admin/AdminLayout";
import AwaitingBackend from "@/components/admin/cv/AwaitingBackend";
import { Clapperboard } from "lucide-react";

export default function Studio() {
  return (
    <AdminLayout>
      <div className="cv-dash">
        <main className="cv-dash__main">
          <header className="cv-dash__head">
            <div style={{ minWidth: 0 }}>
              <h1 className="cv-dash__title">Studio</h1>
              <p className="cv-dash__sub">Nothing in the queue</p>
            </div>
            <button type="button" className="cv-dash__range" disabled>
              <Clapperboard size={15} /> New video
            </button>
          </header>

          <AwaitingBackend
            what="Both halves of making a video in one place: a script going out as a finished, checked video, and filmed footage coming back as a cut timeline — with the same three approval stops across both, and the credit estimate before anything is spent."
            steps={[
              {
                title: "A queue to put a video in",
                detail: "One table for the video and one for its clips, plus the three approval stops as real state rather than a chat you have to remember the position in.",
                mine: true,
              },
              {
                title: "Make — wire up what already runs",
                detail: "The script-to-video pipeline works today, in a chat. HeyGen renders you, HyperFrames draws the graphics. Moving it here is wiring, not invention — and it makes stop 2 free, because HyperFrames takes a web page, so the admin can preview a graphic before any credits are spent.",
                mine: true,
              },
              {
                title: "Cut — decide where the work happens",
                detail: "This is the open question, and it is yours. 98 GB of filmed 4K cannot go up to HeyGen's sandbox the way generated clips do. Either the cutting runs on your Mac against the local files, or the footage goes somewhere that can hold it.",
                mine: false,
              },
              {
                title: "The cutting itself",
                detail: "Transcribe, find the silences and the retakes, propose a timeline, render. Once step 3 is settled this is a worker like any other — faster-whisper and ffmpeg do the work.",
                mine: true,
              },
            ]}
            note={
              <>Settled already and carried in the mock: never speed up or slow down you · 25 fps ·
              about −14 LUFS · the small frame is a rounded rectangle, never a circle · the
              nine-point check runs before you see anything · and a review copy under 30 MB,
              because a 98 MB file would not open on your phone.</>
            }
          />

          <section className="cv-row2" style={{ marginTop: 14 }}>
            <section className="cv-card cv-dcard">
              <div className="cv-dcard__h"><span className="cv-dcard__t">Make</span></div>
              <div className="cv-dcard__sub">Script in, finished video out</div>
              <div className="cv-dcard__b">
                <p className="cv-dcard__empty">
                  Nothing queued. This is the half that already works — it just runs in a chat
                  rather than here.
                </p>
              </div>
            </section>
            <section className="cv-card cv-dcard">
              <div className="cv-dcard__h"><span className="cv-dcard__t">Cut</span></div>
              <div className="cv-dcard__sub">Footage in, timeline out</div>
              <div className="cv-dcard__b">
                <p className="cv-dcard__empty">
                  Nothing queued, and nothing can be until step 3 above is decided.
                </p>
              </div>
            </section>
          </section>
        </main>
      </div>
    </AdminLayout>
  );
}
