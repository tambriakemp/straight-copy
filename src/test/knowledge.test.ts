// The tree and the graph are the parts worth testing. A tree built by
// splitting path strings gets one thing wrong — a folder that was never
// indexed, a walk that stopped halfway — and renders a plausible, WRONG
// shape of somebody's drive, with folders in it that do not exist.

import { describe, it, expect } from "vitest";
import {
  buildGraph, buildTree, humanSize, rankDocs, ringLayout, skipLabel,
  type KbDocument, type KbLink,
} from "@/lib/knowledge";

const doc = (over: Partial<KbDocument> & { path: string }): KbDocument => ({
  id: over.id ?? over.path,
  parent_path: over.path.slice(0, over.path.lastIndexOf("/")) || "/",
  name: over.path.slice(over.path.lastIndexOf("/") + 1),
  ext: null,
  mime: null,
  size_bytes: null,
  is_folder: false,
  web_url: null,
  modified_at: null,
  skip_reason: null,
  ...over,
});

describe("humanSize", () => {
  it("scales to the unit a person would use", () => {
    expect(humanSize(0)).toBe("0 B");
    expect(humanSize(900)).toBe("900 B");
    expect(humanSize(1536)).toBe("1.5 KB");
    expect(humanSize(18 * 1024 * 1024)).toBe("18 MB");
    expect(humanSize(95 * 1024 ** 3)).toBe("95 GB");
  });

  it("is a dash for nothing, not 0 B", () => {
    // A folder has no size. Printing 0 B says it is empty, which is a
    // different and wrong claim.
    expect(humanSize(null)).toBe("—");
    expect(humanSize(undefined)).toBe("—");
  });
});

describe("skipLabel", () => {
  it("says why a file has no text", () => {
    expect(skipLabel("unsupported")).toMatch(/indexed by name/);
    expect(skipLabel("too_large")).toBe("Too large to read");
    expect(skipLabel("download_failed")).toBe("Could not be read");
  });

  it("is null when nothing was skipped", () => {
    expect(skipLabel(null)).toBeNull();
    expect(skipLabel("something new")).toBeNull();
  });
});

describe("buildTree", () => {
  const rows = [
    doc({ path: "/03 Brand", is_folder: true, parent_path: "/" }),
    doc({ path: "/03 Brand/Voice.md" }),
    doc({ path: "/03 Brand/Logos", is_folder: true }),
    doc({ path: "/03 Brand/Logos/mark.svg" }),
    doc({ path: "/01 Company", is_folder: true, parent_path: "/" }),
  ];

  it("nests by parent_path", () => {
    const tree = buildTree(rows);
    expect(tree.map((t) => t.doc.name)).toEqual(["01 Company", "03 Brand"]);
    const brand = tree.find((t) => t.doc.name === "03 Brand")!;
    expect(brand.children.map((c) => c.doc.name)).toEqual(["Logos", "Voice.md"]);
    expect(brand.children[0].children[0].doc.name).toBe("mark.svg");
  });

  it("counts everything beneath a folder", () => {
    const brand = buildTree(rows).find((t) => t.doc.name === "03 Brand")!;
    expect(brand.total).toBe(3);
  });

  it("puts folders before files, then alphabetical", () => {
    const tree = buildTree([
      doc({ path: "/zebra.md", parent_path: "/" }),
      doc({ path: "/apple.md", parent_path: "/" }),
      doc({ path: "/Work", is_folder: true, parent_path: "/" }),
    ]);
    expect(tree.map((t) => t.doc.name)).toEqual(["Work", "apple.md", "zebra.md"]);
  });

  it("surfaces an orphan instead of inventing its folder", () => {
    // A walk that stopped early leaves a whole branch of these. A tree
    // that conjures the missing parent is a tree that lies about the
    // drive.
    const tree = buildTree([doc({ path: "/05 Clients/Menovia/brief.md" })]);
    expect(tree).toHaveLength(1);
    expect(tree[0].doc.name).toBe("brief.md");
  });

  it("is empty for nothing", () => {
    expect(buildTree([])).toEqual([]);
  });
});

describe("rankDocs", () => {
  const rows = [
    doc({ path: "/03 Brand/Brand Guide.md", id: "guide" }),
    doc({ path: "/04 Marketing/notes-on-brand.md", id: "notes" }),
    doc({ path: "/03 Brand", is_folder: true, id: "folder" }),
    doc({ path: "/01 Company/handbook.md", id: "unrelated" }),
  ];

  it("puts the file called that above the ones that mention it", () => {
    const out = rankDocs(rows, "brand guide");
    expect(out[0].id).toBe("guide");
  });

  it("sinks folders, which match on name constantly", () => {
    const out = rankDocs(rows, "brand");
    expect(out.map((d) => d.id).indexOf("folder"))
      .toBeGreaterThan(out.map((d) => d.id).indexOf("guide"));
  });

  it("leaves out what does not match at all", () => {
    expect(rankDocs(rows, "brand").some((d) => d.id === "unrelated")).toBe(false);
  });

  it("is empty for an empty query rather than everything", () => {
    expect(rankDocs(rows, "")).toEqual([]);
    expect(rankDocs(rows, "   ")).toEqual([]);
  });
});

describe("buildGraph", () => {
  const a = doc({ path: "/a.md", id: "a" });
  const b = doc({ path: "/b.md", id: "b" });
  const c = doc({ path: "/c.md", id: "c" });
  const folder = doc({ path: "/", is_folder: true, id: "root" });
  const link = (s: string, t: string, kind = "mentions", weight = 1): KbLink =>
    ({ source_id: s, target_id: t, kind, weight });

  it("keeps mentions and drops containment", () => {
    // A tree drawn as a graph is a tree. What is worth seeing here is
    // what REFERS to what.
    const g = buildGraph([a, b, folder], [link("a", "b"), link("root", "a", "contains")]);
    expect(g.edges).toHaveLength(1);
    expect(g.edges[0].kind).toBe("mentions");
  });

  it("draws one edge per pair, whichever way it was found", () => {
    const g = buildGraph([a, b], [link("a", "b"), link("b", "a")]);
    expect(g.edges).toHaveLength(1);
    expect(g.nodes.map((n) => n.degree)).toEqual([1, 1]);
  });

  it("leaves out documents nothing refers to", () => {
    // A hundred unconnected dots round the edge is what makes a map like
    // this unreadable, and the library lists them all anyway.
    const g = buildGraph([a, b, c], [link("a", "b")]);
    expect(g.nodes.map((n) => n.id).sort()).toEqual(["a", "b"]);
  });

  it("ignores an edge pointing at something not indexed", () => {
    const g = buildGraph([a], [link("a", "gone")]);
    expect(g.edges).toEqual([]);
    expect(g.nodes).toEqual([]);
  });

  it("orders nodes by how connected they are", () => {
    const g = buildGraph([a, b, c], [link("a", "b"), link("a", "c")]);
    expect(g.nodes[0].id).toBe("a");
    expect(g.nodes[0].degree).toBe(2);
  });
});

describe("ringLayout", () => {
  const nodes = Array.from({ length: 4 }, (_, i) => ({
    id: `n${i}`, doc: doc({ path: `/n${i}.md`, id: `n${i}` }), degree: 4 - i,
  }));

  it("places every node inside the box", () => {
    const at = ringLayout(nodes, 600, 400);
    expect(at.size).toBe(4);
    for (const { x, y } of at.values()) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(600);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(400);
    }
  });

  it("is the same every time, so you can learn where things are", () => {
    // A force simulation puts the same drive in a different shape on
    // every visit, which is the reason this is a ring and not one.
    expect(ringLayout(nodes, 600, 400)).toEqual(ringLayout(nodes, 600, 400));
  });

  it("is empty for no nodes", () => {
    expect(ringLayout([], 600, 400).size).toBe(0);
  });
});
