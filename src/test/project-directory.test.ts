// The Projects directory rollups. Every one of these is a decision that
// is invisible in a screenshot: the row still renders when it is wrong.

import { describe, it, expect } from "vitest";
import {
  buildProjectRows,
  clientLabel,
  filterProjectRows,
  formatOwed,
  groupByClient,
  owedByProject,
  owedFor,
  projectSignal,
  typesPresent,
  EMPTY_FILTERS,
  type InvoiceRow,
  type ProjectDirectoryRow,
} from "@/lib/projectDirectory";
import { EMPTY_COUNTS, type TaskCounts } from "@/lib/taskCounts";
import type { DirectoryClient, DirectoryProject } from "@/lib/useClientDirectory";

const counts = (over: Partial<TaskCounts> = {}): TaskCounts => ({ ...EMPTY_COUNTS, ...over });

describe("owedByProject", () => {
  const rows: InvoiceRow[] = [
    { client_project_id: "p1", amount_cents: 100_000, status: "sent" },
    { client_project_id: "p1", amount_cents: 50_000, status: "draft" },
    { client_project_id: "p1", amount_cents: 400_000, status: "paid" },
    { client_project_id: "p1", amount_cents: 999_999, status: "void" },
    { client_project_id: "p2", amount_cents: 25_000, status: "overdue" },
  ];

  it("sums what is neither paid nor void", () => {
    const owed = owedByProject(rows);
    expect(owed.get("p1")).toBe(150_000);
    expect(owed.get("p2")).toBe(25_000);
  });

  it("treats a draft invoice as owed", () => {
    // Owed is "still to come off this project", not "overdue". A draft is
    // money the client has not been asked for yet but will be.
    expect(owedByProject([{ client_project_id: "x", amount_cents: 1, status: "draft" }]).get("x")).toBe(1);
  });

  it("ignores both spellings of void, whatever the casing", () => {
    const owed = owedByProject([
      { client_project_id: "x", amount_cents: 500, status: "Void" },
      { client_project_id: "x", amount_cents: 500, status: " VOIDED " },
    ]);
    expect(owed.has("x")).toBe(false);
  });

  it("skips invoices that belong to no project", () => {
    expect(owedByProject([{ client_project_id: null, amount_cents: 900, status: "sent" }]).size).toBe(0);
  });

  it("treats a null amount as zero rather than NaN", () => {
    const owed = owedByProject([
      { client_project_id: "x", amount_cents: null, status: "sent" },
      { client_project_id: "x", amount_cents: 700, status: "sent" },
    ]);
    expect(owed.get("x")).toBe(700);
  });

  it("reports 0 for a project with nothing outstanding", () => {
    expect(owedFor(owedByProject(rows), "nope")).toBe(0);
  });
});

describe("projectSignal", () => {
  it("puts blocked ahead of everything — the work has stopped", () => {
    expect(projectSignal({ archived: false, counts: counts({ total: 9, done: 2, open: 7, blocked: 2, needsReview: 3 }) }))
      .toEqual({ label: "2 blocked", tone: "red" });
  });

  it("falls to needs-review next", () => {
    expect(projectSignal({ archived: false, counts: counts({ total: 9, done: 2, open: 7, needsReview: 3 }) }))
      .toEqual({ label: "3 to review", tone: "amber" });
  });

  it("never calls an empty project complete", () => {
    // The whole point. 0 done of 0 total is 100% by arithmetic and
    // "nobody has started" in fact.
    expect(projectSignal({ archived: false, counts: EMPTY_COUNTS }))
      .toEqual({ label: "No tasks yet", tone: "gray" });
  });

  it("says all done only when there was something to do", () => {
    expect(projectSignal({ archived: false, counts: counts({ total: 4, done: 4, open: 0 }) }))
      .toEqual({ label: "All done", tone: "green" });
  });

  it("reports archived whatever the tasks say", () => {
    expect(projectSignal({ archived: true, counts: counts({ total: 9, open: 7, blocked: 4 }) }))
      .toEqual({ label: "Archived", tone: "gray" });
  });
});

// ----------------------------------------------------------------- rows

const clients: DirectoryClient[] = [
  { id: "c1", business_name: "Menovia LLC", contact_name: "Khadra Kahin", contact_email: null, archived: false, internal: false, created_at: "", tier: null },
  { id: "c2", business_name: "Sims Resource Group", contact_name: null, contact_email: null, archived: false, internal: false, created_at: "", tier: null },
];

const project = (over: Partial<DirectoryProject> & { id: string; client_id: string }): DirectoryProject => ({
  name: "A project", type: "web_development", status: "active", ...over,
});

const byClient = new Map<string, DirectoryProject[]>([
  ["c1", [
    project({ id: "p1", client_id: "c1", name: "Menovia.ai", type: "app_development" }),
    project({ id: "p2", client_id: "c1", name: "Menovia.health", status: "archived" }),
  ]],
  ["c2", [project({ id: "p3", client_id: "c2", name: "Sims site", type: "marketing" })]],
]);

function rows(): ProjectDirectoryRow[] {
  return buildProjectRows({
    projectsByClient: byClient,
    clients,
    counts: new Map([["p1", counts({ total: 10, done: 4, open: 6, blocked: 1 })]]),
    owed: new Map([["p1", 240_000]]),
  });
}

describe("clientLabel", () => {
  it("prefers the person over the company", () => {
    expect(clientLabel(clients[0])).toBe("Khadra Kahin");
  });
  it("falls back to the company, then to a placeholder", () => {
    expect(clientLabel(clients[1])).toBe("Sims Resource Group");
    expect(clientLabel({ business_name: null, contact_name: null })).toBe("Untitled client");
    expect(clientLabel(undefined)).toBe("Unknown client");
  });
});

describe("buildProjectRows", () => {
  it("joins counts, money and the client name onto each project", () => {
    const r = rows().find((x) => x.id === "p1")!;
    expect(r).toMatchObject({
      name: "Menovia.ai", clientName: "Khadra Kahin",
      owedCents: 240_000, archived: false,
    });
    expect(r.counts.total).toBe(10);
    expect(r.signal).toEqual({ label: "1 blocked", tone: "red" });
  });

  it("gives a project with no tasks and no invoices zeroes, not undefined", () => {
    const r = rows().find((x) => x.id === "p3")!;
    expect(r.counts).toEqual(EMPTY_COUNTS);
    expect(r.owedCents).toBe(0);
  });

  it("reads archived off status", () => {
    expect(rows().find((x) => x.id === "p2")!.archived).toBe(true);
  });
});

describe("filterProjectRows", () => {
  it("hides archived by default", () => {
    const out = filterProjectRows(rows(), EMPTY_FILTERS);
    expect(out.map((r) => r.id).sort()).toEqual(["p1", "p3"]);
  });

  it("shows only archived when asked, and everything when asked", () => {
    expect(filterProjectRows(rows(), { ...EMPTY_FILTERS, status: "archived" }).map((r) => r.id)).toEqual(["p2"]);
    expect(filterProjectRows(rows(), { ...EMPTY_FILTERS, status: "all" })).toHaveLength(3);
  });

  it("searches the client name as well as the project name", () => {
    // "Menovia" is how Bree thinks of p1, and p1 does carry it — but
    // searching a client whose name is nowhere in the title has to work.
    const out = filterProjectRows(rows(), { ...EMPTY_FILTERS, query: "khadra" });
    expect(out.map((r) => r.id)).toEqual(["p1"]);
  });

  it("is case and whitespace insensitive", () => {
    expect(filterProjectRows(rows(), { ...EMPTY_FILTERS, query: "  MENOVIA.AI " }).map((r) => r.id)).toEqual(["p1"]);
  });

  it("filters by client and by type", () => {
    expect(filterProjectRows(rows(), { ...EMPTY_FILTERS, clientId: "c2" }).map((r) => r.id)).toEqual(["p3"]);
    expect(filterProjectRows(rows(), { ...EMPTY_FILTERS, type: "app_development" }).map((r) => r.id)).toEqual(["p1"]);
  });

  it("combines filters rather than widening", () => {
    expect(filterProjectRows(rows(), { ...EMPTY_FILTERS, clientId: "c2", type: "app_development" })).toHaveLength(0);
  });
});

describe("groupByClient", () => {
  it("orders clients alphabetically", () => {
    const g = groupByClient(filterProjectRows(rows(), { ...EMPTY_FILTERS, status: "all" }));
    expect(g.map((x) => x.clientName)).toEqual(["Khadra Kahin", "Sims Resource Group"]);
  });

  it("sinks archived projects below live ones inside a client", () => {
    const g = groupByClient(filterProjectRows(rows(), { ...EMPTY_FILTERS, status: "all" }));
    expect(g[0].rows.map((r) => r.id)).toEqual(["p1", "p2"]);
  });
});

describe("typesPresent", () => {
  it("lists each type once", () => {
    expect(typesPresent(rows())).toEqual(["app_development", "marketing", "web_development"]);
  });
});

describe("formatOwed", () => {
  it("shows a dash rather than $0, which reads as a real figure", () => {
    expect(formatOwed(0)).toBe("—");
  });
  it("drops the cents", () => {
    expect(formatOwed(240_000)).toBe("$2,400");
  });
});
