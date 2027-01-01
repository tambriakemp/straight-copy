// Knowledge — design/knowledge-mock.html.
//
// OneDrive is the source of truth and this page never writes to it. That
// rule is the whole design, and it is there because a wiki was deleted
// from this repo in December for going stale: it was a second place to
// put things, so keeping it current was a separate chore nobody did.
// Here there is nothing to keep in step — Bree writes in the folder she
// already writes in, and this reads. Every row links straight back out to
// the real file.
//
// Map first, then Library. The mock had it the other way round and Bree
// asked for the swap, which is right: the library is a list you go to
// when you know what you are after, and the map is the thing you open
// this page to look at.

import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import {
  ChevronDown, ChevronRight, ExternalLink, FileText, Folder, FolderOpen,
  Loader2, RefreshCw, Search, Sparkles,
} from "lucide-react";
import {
  buildGraph, buildTree, humanSize, rankDocs, ringLayout, skipLabel,
  useKnowledge, type KbDocument, type TreeNode,
} from "@/lib/knowledge";
import { useCalendarConnections } from "@/lib/calendarConnections";

type Tab = "map" | "library" | "ask";

const ONEDRIVE_FOLDER =
  "https://onedrive.live.com?cid=491325512C84E532&id=491325512C84E532!310164";

function Row({ doc, depth, open, onToggle, hasChildren, total }: {
  doc: KbDocument; depth: number; open: boolean;
  onToggle: () => void; hasChildren: boolean; total: number;
}) {
  const skip = skipLabel(doc.skip_reason);
  return (
    <div className="cv-kbr" style={{ paddingLeft: 10 + depth * 18 }}>
      {doc.is_folder ? (
        <button type="button" className="cv-kbr__tw" onClick={onToggle} aria-label={open ? "Collapse" : "Expand"}>
          {hasChildren ? (open ? <ChevronDown size={13} /> : <ChevronRight size={13} />) : <span />}
        </button>
      ) : <span className="cv-kbr__tw" />}

      <span className="cv-kbr__i">
        {doc.is_folder
          ? (open ? <FolderOpen size={14} /> : <Folder size={14} />)
          : <FileText size={14} />}
      </span>

      <span className="cv-kbr__n">{doc.name}</span>
      {skip ? <span className="cv-kbr__skip">{skip}</span> : null}

      <span className="cv-kbr__s">
        {doc.is_folder ? `${total} item${total === 1 ? "" : "s"}` : humanSize(doc.size_bytes)}
      </span>
      {doc.web_url ? (
        <a className="cv-kbr__x" href={doc.web_url} target="_blank" rel="noreferrer" title="Open in OneDrive">
          <ExternalLink size={12} />
        </a>
      ) : <span className="cv-kbr__x" />}
    </div>
  );
}

function Tree({ nodes, depth, openPaths, toggle }: {
  nodes: TreeNode[]; depth: number;
  openPaths: Set<string>; toggle: (path: string) => void;
}) {
  return (
    <>
      {nodes.map((n) => {
        const open = openPaths.has(n.doc.path);
        return (
          <div key={n.doc.id}>
            <Row
              doc={n.doc} depth={depth} open={open}
              hasChildren={n.children.length > 0}
              total={n.total}
              onToggle={() => toggle(n.doc.path)}
            />
            {open && n.children.length > 0 ? (
              <Tree nodes={n.children} depth={depth + 1} openPaths={openPaths} toggle={toggle} />
            ) : null}
          </div>
        );
      })}
    </>
  );
}

export default function Knowledge() {
  const { docs, links, notMigrated, loading, reload } = useKnowledge();
  const { rows: connections } = useCalendarConnections();
  const drive = connections.find((c) => c.provider === "microsoft_onedrive");
  const connected = drive?.status === "connected";

  const [tab, setTab] = useState<Tab>("map");
  const [query, setQuery] = useState("");
  const [openPaths, setOpenPaths] = useState<Set<string>>(() => new Set());
  const [indexing, setIndexing] = useState(false);
  const [hover, setHover] = useState<string | null>(null);

  const files = useMemo(() => docs.filter((d) => !d.is_folder), [docs]);
  const tree = useMemo(() => buildTree(docs), [docs]);
  const graph = useMemo(() => buildGraph(docs, links), [docs, links]);
  const results = useMemo(() => rankDocs(docs, query), [docs, query]);
  const withText = files.filter((d) => !d.skip_reason).length;

  const toggle = (path: string) => setOpenPaths((prev) => {
    const next = new Set(prev);
    if (next.has(path)) next.delete(path); else next.add(path);
    return next;
  });

  const runIndex = useCallback(async () => {
    setIndexing(true);
    const { data, error } = await supabase.functions.invoke("onedrive-index", { body: {} });
    const out = data as {
      error?: string; indexed?: number; withText?: number; links?: number;
      removed?: number; seconds?: number; issues?: string[];
    } | null;
    setIndexing(false);
    if (error || out?.error) {
      toast.error(out?.error ?? error?.message ?? "Could not index the drive.");
      return;
    }
    reload();
    toast.success(`${out?.indexed ?? 0} items indexed`, {
      description: [
        out?.withText ? `${out.withText} with text` : null,
        out?.links ? `${out.links} links` : null,
        out?.removed ? `${out.removed} gone from the drive` : null,
        out?.seconds !== undefined ? `${out.seconds}s` : null,
      ].filter(Boolean).join(" · ") || undefined,
    });
    if (out?.issues?.length) {
      toast.error("Some of it did not index", { description: out.issues.join(" · ") });
    }
  }, [reload]);

  // The map is drawn at a fixed size and laid out deterministically, so
  // the same drive is the same shape every visit. A force simulation
  // rearranges it on every load and you can never learn where anything
  // is — see ringLayout.
  const W = 900;
  const H = 520;
  const at = useMemo(() => ringLayout(graph.nodes, W, H), [graph.nodes]);

  const sub = notMigrated
    ? "the tables are not there yet"
    : !connected
      ? "OneDrive not connected"
      : docs.length === 0
        ? "connected, not indexed yet"
        : `${files.length} file${files.length === 1 ? "" : "s"} · ${withText} searchable · ${graph.edges.length} links`;

  return (
    <AdminLayout>
      <div className="cv-mt">
        <header className="cv-mt__head">
          <div style={{ minWidth: 0 }}>
            <h1 className="cv-mt__title">Knowledge</h1>
            <p className="cv-mt__meta">One OneDrive folder · {sub}</p>
          </div>
          <div className="cv-mt__acts">
            <label className="cv-search cv-search--sm">
              <Search size={15} />
              <input
                value={query}
                placeholder="Search the drive…"
                onChange={(e) => { setQuery(e.target.value); if (e.target.value) setTab("library"); }}
              />
            </label>
            {connected ? (
              <button type="button" className="cv-dash__range" onClick={() => void runIndex()} disabled={indexing}>
                {indexing
                  ? <><Loader2 size={15} className="cv-spin" /> Indexing…</>
                  : <><RefreshCw size={15} /> Re-index</>}
              </button>
            ) : null}
            <a className="cv-dash__range" href={ONEDRIVE_FOLDER} target="_blank" rel="noreferrer">
              <FolderOpen size={15} /> OneDrive
            </a>
            <button type="button" className="cv-dash__range cv-dash__range--p" onClick={() => setTab("ask")}>
              <Sparkles size={15} /> Ask
            </button>
          </div>
        </header>

        <div className="cv-tabs">
          <button type="button" className={tab === "map" ? "on" : undefined} onClick={() => setTab("map")}>
            Map{graph.nodes.length ? <span className="cnt">{graph.nodes.length}</span> : null}
          </button>
          <button type="button" className={tab === "library" ? "on" : undefined} onClick={() => setTab("library")}>
            Library{files.length ? <span className="cnt">{files.length}</span> : null}
          </button>
          <button type="button" className={tab === "ask" ? "on" : undefined} onClick={() => setTab("ask")}>
            Ask
          </button>
        </div>

        {notMigrated ? (
          <section className="cv-card cv-card-pad">
            <p className="cv-mt__empty">
              The kb_documents tables are not there yet — run the migration and this fills in.
            </p>
          </section>
        ) : !connected ? (
          <section className="cv-card cv-card-pad">
            <h2 className="cv-mt__h2">Connect OneDrive</h2>
            <p className="cv-mt__hint">
              Read-only. This indexes one folder and never writes to the drive — the scope it asks
              for could not if it tried. Set the client ID and secret in{" "}
              <a className="cv-lnk" href="/admin/settings?tab=connections">Settings → Connections</a>,
              then connect, then press Re-index.
            </p>
            {drive?.last_error ? <p className="cv-mt__err">{drive.last_error}</p> : null}
          </section>
        ) : loading ? (
          <p className="cv-mt__empty">Loading…</p>
        ) : docs.length === 0 ? (
          <section className="cv-card cv-card-pad">
            <h2 className="cv-mt__h2">Nothing indexed yet</h2>
            <p className="cv-mt__hint">
              Press Re-index. It walks the Cre8 Visions folder, records every file, and reads the
              words out of the text ones — the folder is 95 GB but only about 18 MB of it is words,
              so this is a minute, not an afternoon.
            </p>
          </section>
        ) : tab === "map" ? (
          <section className="cv-card" style={{ padding: 16 }}>
            {graph.nodes.length === 0 ? (
              <p className="cv-mt__empty" style={{ padding: 30, textAlign: "center" }}>
                Nothing refers to anything yet. The map draws documents that name each other by
                filename — once a few do, they appear here.
              </p>
            ) : (
              <>
                <svg className="cv-map" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Document map">
                  {graph.edges.map((e, i) => {
                    const a = at.get(e.source);
                    const b = at.get(e.target);
                    if (!a || !b) return null;
                    const lit = hover === e.source || hover === e.target;
                    return (
                      <line
                        key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                        className={`cv-map__e${lit ? " cv-map__e--on" : ""}`}
                        strokeWidth={Math.min(3, 0.6 + e.weight * 0.3)}
                      />
                    );
                  })}
                  {graph.nodes.map((n) => {
                    const p = at.get(n.id);
                    if (!p) return null;
                    const r = Math.min(17, 6 + n.degree * 1.6);
                    return (
                      <g
                        key={n.id}
                        onMouseEnter={() => setHover(n.id)}
                        onMouseLeave={() => setHover(null)}
                        style={{ cursor: n.doc.web_url ? "pointer" : "default" }}
                        onClick={() => { if (n.doc.web_url) window.open(n.doc.web_url, "_blank", "noreferrer"); }}
                      >
                        <circle cx={p.x} cy={p.y} r={r}
                          className={`cv-map__n${hover === n.id ? " cv-map__n--on" : ""}`} />
                        <text x={p.x} y={p.y + r + 13} className="cv-map__l">
                          {n.doc.name.length > 26 ? `${n.doc.name.slice(0, 24)}…` : n.doc.name}
                        </text>
                      </g>
                    );
                  })}
                </svg>
                <p className="cv-mt__hint" style={{ margin: "10px 2px 0" }}>
                  Each circle is a document, sized by how many others name it; a line means one
                  names the other by filename. Folders and their contents are left out — a tree
                  drawn as a graph is still a tree. Click a circle to open the file in OneDrive.
                </p>
              </>
            )}
          </section>
        ) : tab === "library" ? (
          <section className="cv-card" style={{ padding: "8px 0" }}>
            {query ? (
              results.length === 0 ? (
                <p className="cv-mt__empty" style={{ padding: 24, textAlign: "center" }}>
                  Nothing matches “{query}”.
                </p>
              ) : results.slice(0, 200).map((d) => (
                <Row key={d.id} doc={d} depth={0} open={false} hasChildren={false}
                  total={0} onToggle={() => {}} />
              ))
            ) : (
              <Tree nodes={tree} depth={0} openPaths={openPaths} toggle={toggle} />
            )}
          </section>
        ) : (
          <section className="cv-card cv-card-pad">
            <h2 className="cv-mt__h2">Ask</h2>
            <p className="cv-mt__hint">
              Not built. The index is here and the agents already have a tool loop, so what is left
              is one entry in <code>_shared/agents/table-access.ts</code> — the file that decides
              what an agent may read, and the security boundary, since agents run as service role
              and bypass RLS. Worth doing once the index has been run against the real drive and
              we can see what it actually holds.
            </p>
          </section>
        )}
      </div>
    </AdminLayout>
  );
}
