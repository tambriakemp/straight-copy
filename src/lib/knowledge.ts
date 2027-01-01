// The knowledge base on the front end.
//
// kb_documents is a mirror of a OneDrive folder and this page never
// writes to it — every row links straight back out to the real file,
// because OneDrive is the source of truth and this is a finding aid.
//
// Everything above the hooks is pure. The tree and the graph are the
// parts worth testing: a tree built by splitting paths gets one thing
// wrong — a folder with no indexed children, or a file whose parent was
// skipped — and renders a plausible, wrong shape of somebody's drive.

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isMissingRelation } from "@/lib/missingColumn";

export interface KbDocument {
  id: string;
  path: string;
  parent_path: string | null;
  name: string;
  ext: string | null;
  mime: string | null;
  size_bytes: number | null;
  is_folder: boolean;
  web_url: string | null;
  modified_at: string | null;
  skip_reason: string | null;
  /** Only loaded for a single document, never for the list. */
  content?: string | null;
}

export interface KbLink {
  source_id: string;
  target_id: string;
  kind: string;
  weight: number;
}

// ------------------------------------------------------------------ format

export function humanSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let n = bytes / 1024;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  // A decimal under ten, none over it: 1.5 KB is worth knowing, 18.3 MB
  // is noise in a column you scan.
  return `${n >= 10 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
}

/** Why a file has no searchable text.
 *
 *  Spelled out rather than left blank, because an unsearchable file and
 *  an empty one look identical otherwise — and one of those is a bug
 *  worth chasing while the other is a video. */
export function skipLabel(reason: string | null | undefined): string | null {
  switch (reason) {
    case "unsupported": return "Not text — indexed by name";
    case "too_large": return "Too large to read";
    case "download_failed": return "Could not be read";
    case "binary": return "Not text — indexed by name";
    default: return null;
  }
}

// ------------------------------------------------------------------ tree

export interface TreeNode {
  doc: KbDocument;
  children: TreeNode[];
  /** Everything beneath it, folders included. */
  total: number;
}

/**
 * The folder tree, from flat rows.
 *
 * Built by joining parent_path to path rather than by splitting strings,
 * so a file whose folder was never indexed surfaces at the top instead of
 * inventing the folder it claims to be in. A drive has orphans — a walk
 * that stopped early leaves a whole branch of them — and a tree that
 * quietly conjures their parents is a tree that lies about the drive.
 */
export function buildTree(docs: KbDocument[]): TreeNode[] {
  const nodes = new Map<string, TreeNode>();
  for (const doc of docs) nodes.set(doc.path, { doc, children: [], total: 0 });

  const roots: TreeNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.doc.parent_path ? nodes.get(node.doc.parent_path) : undefined;
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  }

  const sort = (list: TreeNode[]) => {
    list.sort((a, b) => {
      if (a.doc.is_folder !== b.doc.is_folder) return a.doc.is_folder ? -1 : 1;
      return a.doc.name.localeCompare(b.doc.name);
    });
    for (const n of list) { sort(n.children); n.total = count(n); }
  };
  const count = (n: TreeNode): number =>
    n.children.reduce((sum, c) => sum + 1 + count(c), 0);

  sort(roots);
  return roots;
}

// ------------------------------------------------------------------ search

/**
 * Rank matches for a typed query.
 *
 * A name match beats a path match beats a body match, because somebody
 * typing "brand guide" wants the file called that, not the forty that
 * mention it. Folders sink: they match on name constantly and are almost
 * never the answer.
 */
export function rankDocs(docs: KbDocument[], query: string): KbDocument[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);

  const scored: { doc: KbDocument; score: number }[] = [];
  for (const doc of docs) {
    const name = doc.name.toLowerCase();
    const path = doc.path.toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (name === term) score += 100;
      else if (name.includes(term)) score += 40;
      if (path.includes(term)) score += 10;
    }
    if (!score) continue;
    if (doc.is_folder) score -= 25;
    scored.push({ doc, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.doc.name.localeCompare(b.doc.name))
    .map((s) => s.doc);
}

// ------------------------------------------------------------------ graph

export interface GraphNode {
  id: string;
  doc: KbDocument;
  /** How many edges touch it — what decides how big it is drawn. */
  degree: number;
}

export interface GraphEdge { source: string; target: string; kind: string; weight: number }

export interface Graph { nodes: GraphNode[]; edges: GraphEdge[] }

/**
 * The map's data.
 *
 * Folders are left out and so is every `contains` edge: a tree drawn as a
 * graph is a tree, and the thing worth seeing here is what REFERS to
 * what. Documents with no references either way are dropped too — a
 * hundred unconnected dots round the edge is the noise that makes a map
 * like this unreadable, and the library lists them all anyway.
 */
export function buildGraph(docs: KbDocument[], links: KbLink[]): Graph {
  const byId = new Map(docs.filter((d) => !d.is_folder).map((d) => [d.id, d]));
  const degree = new Map<string, number>();
  const edges: GraphEdge[] = [];
  const seen = new Set<string>();

  for (const link of links) {
    if (link.kind !== "mentions") continue;
    if (!byId.has(link.source_id) || !byId.has(link.target_id)) continue;
    if (link.source_id === link.target_id) continue;
    // One edge per pair, whichever way round it was found.
    const key = [link.source_id, link.target_id].sort().join(":");
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({
      source: link.source_id, target: link.target_id,
      kind: link.kind, weight: link.weight,
    });
    degree.set(link.source_id, (degree.get(link.source_id) ?? 0) + 1);
    degree.set(link.target_id, (degree.get(link.target_id) ?? 0) + 1);
  }

  const nodes: GraphNode[] = [];
  for (const [id, d] of degree) {
    const doc = byId.get(id);
    if (doc) nodes.push({ id, doc, degree: d });
  }
  nodes.sort((a, b) => b.degree - a.degree);
  return { nodes, edges };
}

/** Where to draw each node, laid out by hand rather than simulated.
 *
 *  A circle ordered by degree: the most-referred-to document sits at the
 *  top and the rest go round clockwise. Deterministic on purpose — a
 *  force simulation puts the same drive in a different shape every visit,
 *  so you cannot learn where anything is. */
export function ringLayout(
  nodes: GraphNode[], width: number, height: number,
): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>();
  if (!nodes.length) return out;
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.max(60, Math.min(width, height) / 2 - 56);
  // Two rings once there are enough to crowd one: the well-connected
  // inside, the rest outside.
  const inner = nodes.slice(0, Math.min(nodes.length, 10));
  const outer = nodes.slice(inner.length);
  const place = (list: GraphNode[], radius: number) => {
    list.forEach((n, i) => {
      const angle = (i / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2;
      out.set(n.id, { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius });
    });
  };
  if (outer.length) {
    place(inner, r * 0.45);
    place(outer, r);
  } else {
    place(inner, r * 0.8);
  }
  return out;
}

// ------------------------------------------------------------------ hooks

const COLUMNS = "id, path, parent_path, name, ext, mime, size_bytes, is_folder,"
  + " web_url, modified_at, skip_reason";

export interface KnowledgeState {
  docs: KbDocument[];
  links: KbLink[];
  notMigrated: boolean;
  loading: boolean;
  reload: () => void;
}

export function useKnowledge(): KnowledgeState {
  const [docs, setDocs] = useState<KbDocument[]>([]);
  const [links, setLinks] = useState<KbLink[]>([]);
  const [notMigrated, setNotMigrated] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    type Q = {
      from: (t: string) => {
        select: (c: string) => Promise<{ data: unknown[] | null; error: { code?: string; message?: string } | null }> & {
          order: (c: string, o: { ascending: boolean }) => Promise<{
            data: unknown[] | null; error: { code?: string; message?: string } | null;
          }>;
        };
      };
    };
    const db = supabase as unknown as Q;

    const [d, l] = await Promise.all([
      db.from("kb_documents").select(COLUMNS).order("path", { ascending: true }),
      db.from("kb_links").select("source_id, target_id, kind, weight"),
    ]);

    if (isMissingRelation(d.error) || isMissingRelation(l.error)) {
      setNotMigrated(true);
      setDocs([]);
      setLinks([]);
      setLoading(false);
      return;
    }
    setNotMigrated(false);
    setDocs((d.data ?? []) as KbDocument[]);
    setLinks((l.data ?? []) as KbLink[]);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  return { docs, links, notMigrated, loading, reload: () => { void load(); } };
}
