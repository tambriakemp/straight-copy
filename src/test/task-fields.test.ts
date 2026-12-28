// Custom fields. The part worth testing is not the reading — it is what
// gets hidden, and which values count as set.
//
// A task with twelve defined fields and three filled in should show
// three. Get it wrong in the other direction and every task page is nine
// rows of the word "Empty"; get `false` and `0` wrong and the two answers
// that look like nothing are the two that disappear.

import { describe, it, expect } from "vitest";
import {
  fieldRows, fieldView, formatValue, isFilled, percentOf, scopeLabel,
  type FieldDef,
} from "@/lib/taskFields";

const def = (over: Partial<FieldDef> = {}): FieldDef => ({
  id: over.id ?? "f1",
  scope: "global",
  client_project_id: null,
  key: "k",
  label: "A field",
  kind: "text",
  options: [],
  help: null,
  order_index: 0,
  archived: false,
  ...over,
});

describe("isFilled", () => {
  it("counts false and zero as answers", () => {
    // Billable: No, and Progress: 0% are both things somebody decided.
    // A loose truthiness check hides exactly those two.
    expect(isFilled(false)).toBe(true);
    expect(isFilled(0)).toBe(true);
  });

  it("does not count nothing", () => {
    expect(isFilled(null)).toBe(false);
    expect(isFilled(undefined)).toBe(false);
    expect(isFilled("")).toBe(false);
    expect(isFilled("   ")).toBe(false);
    expect(isFilled([])).toBe(false);
  });
});

describe("formatValue", () => {
  it("prints each kind the way the field means it", () => {
    expect(formatValue(def({ kind: "boolean" }), true)).toBe("Yes");
    expect(formatValue(def({ kind: "boolean" }), false)).toBe("No");
    expect(formatValue(def({ kind: "percent" }), 35.4)).toBe("35%");
    expect(formatValue(def({ kind: "number" }), "12")).toBe("12");
    expect(formatValue(def({ kind: "text" }), "Client")).toBe("Client");
  });

  it("prints a date as a date and leaves a non-date alone", () => {
    expect(formatValue(def({ kind: "date" }), "2027-01-06")).toMatch(/2027/);
    expect(formatValue(def({ kind: "date" }), "sometime")).toBe("sometime");
  });

  it("is empty for nothing, so the row can say Empty once", () => {
    expect(formatValue(def(), null)).toBe("");
    expect(formatValue(def({ kind: "percent" }), "")).toBe("");
  });
});

describe("percentOf", () => {
  it("is a number only for a percent field", () => {
    expect(percentOf(def({ kind: "percent" }), 35)).toBe(35);
    expect(percentOf(def({ kind: "text" }), 35)).toBeNull();
    expect(percentOf(def({ kind: "percent" }), null)).toBeNull();
  });

  it("clamps, so a bad value cannot draw a bar past its track", () => {
    expect(percentOf(def({ kind: "percent" }), 240)).toBe(100);
    expect(percentOf(def({ kind: "percent" }), -5)).toBe(0);
  });
});

describe("fieldRows", () => {
  const global1 = def({ id: "g1", key: "phase", label: "Project phase", order_index: 10 });
  const global2 = def({ id: "g2", key: "progress", label: "Progress", kind: "percent", order_index: 20 });
  const mine = def({ id: "p1", scope: "project", client_project_id: "proj-a", key: "billable", label: "Billable", order_index: 5 });
  const theirs = def({ id: "p2", scope: "project", client_project_id: "proj-b", key: "x", label: "Other project's", order_index: 1 });

  it("keeps global fields and this project's, and nobody else's", () => {
    const rows = fieldRows([global1, mine, theirs], {}, "proj-a");
    expect(rows.map((r) => r.def.id)).toEqual(["g1", "p1"]);
  });

  it("puts global first, then by order and then by label", () => {
    // mine has a LOWER order_index than either global, and still comes
    // second — scope decides before order does.
    const rows = fieldRows([global2, mine, global1], {}, "proj-a");
    expect(rows.map((r) => r.def.id)).toEqual(["g1", "g2", "p1"]);
  });

  it("drops archived defs but not the value underneath", () => {
    const rows = fieldRows([def({ id: "g1", archived: true })], { g1: "still here" }, "proj-a");
    expect(rows).toHaveLength(0);
  });

  it("shows no project fields when the task has no project", () => {
    expect(fieldRows([global1, mine], {}, null).map((r) => r.def.id)).toEqual(["g1"]);
  });

  it("carries the formatted value and whether it is set", () => {
    const rows = fieldRows([global2], { g2: 0 }, "proj-a");
    expect(rows[0].display).toBe("0%");
    expect(rows[0].filled).toBe(true);
  });
});

describe("fieldView", () => {
  const rows = fieldRows(
    [def({ id: "a", label: "A" }), def({ id: "b", label: "B" }), def({ id: "c", label: "C" })],
    { a: "set" }, null,
  );

  it("hides the empty ones and counts them", () => {
    const view = fieldView(rows, false);
    expect(view.shown.map((r) => r.def.id)).toEqual(["a"]);
    expect(view.emptyCount).toBe(2);
  });

  it("shows everything when asked, and still reports the count", () => {
    const view = fieldView(rows, true);
    expect(view.shown).toHaveLength(3);
    expect(view.emptyCount).toBe(2);
  });
});

describe("scopeLabel", () => {
  it("says which it is, because that is the whole model", () => {
    expect(scopeLabel(def({ scope: "global" }))).toBe("All projects");
    expect(scopeLabel(def({ scope: "project", client_project_id: "p" }))).toBe("This project");
  });
});
