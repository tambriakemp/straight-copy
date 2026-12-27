// Knowledge — design/knowledge-mock.html.
//
// OneDrive is the source of truth and this page never writes to it. That
// rule is the whole design, and it is there because a wiki was deleted
// from this repo in December for going stale: it was a second place to
// put things, so keeping it current was a separate chore. Here there is
// nothing to keep in step — Bree writes in the folder she already writes
// in, and the app reads.
//
// What is settled, from the session on 27 Dec:
//   - The drive IS reachable. The connector's two SEARCH tools fail, but
//     direct reads work; the tree below was read from the live drive.
//   - Graphify (Graphify-Labs/graphify) builds the graph, and it has no
//     OneDrive support of any kind — it reads a local folder. The sync
//     client already puts one on disk, so that is the whole integration.
//   - 95 GB in the folder, of which 92.6 is 05 Clients and 67 is Past
//     alone. The documents weigh about 18 MB, which is what makes a
//     scheduled job practical instead of a laptop.

import AdminLayout from "@/components/admin/AdminLayout";
import AwaitingBackend from "@/components/admin/cv/AwaitingBackend";
import { FolderOpen } from "lucide-react";

// Read from the live drive on 2026-12-27. Shown because it is true, and
// because the shape of it is the argument for how this gets built.
const TREE: Array<{ name: string; size: string; note?: string }> = [
  { name: "AGENTS.md", size: "1.4 KB", note: "rules" },
  { name: "CLAUDE.md", size: "11 bytes", note: "empty" },
  { name: "01 Company", size: "15 MB" },
  { name: "02 Finance", size: "633 KB" },
  { name: "03 Brand", size: "1.8 MB" },
  { name: "04 Marketing", size: "225 MB" },
  { name: "05 Clients", size: "92.6 GB", note: "Active 25.6 GB · Past 67 GB" },
  { name: "06 Products", size: "2.3 GB" },
  { name: "07 Service Delivery", size: "82 KB" },
];

export default function Knowledge() {
  return (
    <AdminLayout>
      <div className="cv-dash">
        <main className="cv-dash__main">
          <header className="cv-dash__head">
            <div style={{ minWidth: 0 }}>
              <h1 className="cv-dash__title">Knowledge</h1>
              <p className="cv-dash__sub">One OneDrive folder · not indexed yet</p>
            </div>
            <a className="cv-dash__range"
              href="https://onedrive.live.com?cid=491325512C84E532&id=491325512C84E532!310164"
              target="_blank" rel="noreferrer">
              <FolderOpen size={15} /> Open in OneDrive
            </a>
          </header>

          <AwaitingBackend
            what="Everything in the Cre8 Visions folder, searchable by meaning, with a map of what refers to what — and every row linking straight back out to the real file, because this page reads and OneDrive stays the source of truth."
            steps={[
              {
                title: "Decide where Graphify runs",
                detail: "Your Mac, or a scheduled job that pulls the documents down. Both work. The folder is 95 GB but only about 18 MB of it is words, so the job is a minute — this is a choice, not a constraint.",
                mine: false,
              },
              {
                title: "Index the folder",
                detail: "graphify . over the synced folder. It produces graph.json, GRAPH_REPORT.md and a 2D viewer, and does the hard part for us: edges, clusters and the most-connected documents.",
                mine: false,
              },
              {
                title: "Read graph.json into Postgres",
                detail: "Three tables — documents, edges, chunks — plus pgvector, which this project already has.",
                mine: true,
              },
              {
                title: "Resolve the OneDrive links",
                detail: "The one thing neither Graphify nor a local path can give you: a browser cannot open ~/OneDrive/… , so each file needs its web URL looked up once through Microsoft Graph and stored.",
                mine: true,
              },
              {
                title: "Let the agents read it",
                detail: "One entry in _shared/agents/table-access.ts and all six get it at once. That file is the security boundary, since agents run as service role and bypass RLS.",
                mine: true,
              },
            ]}
            note={
              <>Two switches are already decided and will ship on: <b>never index credentials</b>,
              because your project notes carried plaintext client passwords until December and six
              service-role agents can reach anything indexed; and <b>no editing from this page</b>,
              even though <code>Files.ReadWrite.All</code> is granted — a page that can write is a
              page that can disagree with OneDrive.</>
            }
          />

          <section className="cv-row2" style={{ marginTop: 14 }}>
            <section className="cv-card cv-dcard">
              <div className="cv-dcard__h"><span className="cv-dcard__t">The folder</span></div>
              <div className="cv-dcard__sub">Read from your drive on 27 December · sizes are real</div>
              <div className="cv-dcard__b">
                <div className="cv-tree">
                  {TREE.map((t) => (
                    <div className="cv-tree__r" key={t.name}>
                      <span className="cv-tree__n">{t.name}</span>
                      {t.note && <span className="cv-chip cv-chip--gray cv-tree__note">{t.note}</span>}
                      <span className="cv-tree__s">{t.size}</span>
                    </div>
                  ))}
                </div>
                <p className="cv-tree__foot">
                  95 GB in total and almost none of it is words. That is why indexing is cheap:
                  exclude <b>Past</b> and the media and the whole document set is about 18 MB.
                </p>
              </div>
            </section>

            <section className="cv-card cv-dcard">
              <div className="cv-dcard__h"><span className="cv-dcard__t">Ask</span></div>
              <div className="cv-dcard__sub">Answers cite the file and link back to it</div>
              <div className="cv-dcard__b">
                <p className="cv-dcard__empty">
                  Nothing indexed yet. Once it is, answers show their sources <i>and their match
                  scores</i> — a knowledge base that answers confidently off one weak match is
                  worse than none, because you stop checking.
                </p>
              </div>
            </section>
          </section>
        </main>
      </div>
    </AdminLayout>
  );
}
