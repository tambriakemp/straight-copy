// A filtered board has to survive being a link, which is the whole reason
// this mapping exists. These pin the round trip and the two decisions that
// are easy to undo by accident: defaults are omitted from the string, and
// an unrecognised value falls back rather than filtering to nothing.
import { describe, it, expect } from "vitest";
import {
  BOARD_DEFAULTS,
  boardLink,
  filtersFromSearch,
  searchFromFilters,
  type BoardFilters,
} from "../lib/taskBoardUrl";

describe("filtersFromSearch", () => {
  it("gives the defaults for an empty search", () => {
    expect(filtersFromSearch("")).toEqual(BOARD_DEFAULTS);
  });

  it("reads every filter", () => {
    const f = filtersFromSearch(
      "?view=kanban&project=p1&epic=e1&assignee=admin&tag=urgent&status=blocked",
    );
    expect(f).toEqual({
      view: "kanban", project: "p1", epic: "e1",
      assignee: "admin", tag: "urgent", status: "blocked",
    });
  });

  it("falls back to the default view for a value it does not know", () => {
    // "board" is what someone types from memory, and old links carry it.
    // Showing the default beats showing nothing.
    expect(filtersFromSearch("?view=board").view).toBe("kanban");
  });

  it("keeps the other filters when the view is unrecognised", () => {
    const f = filtersFromSearch("?view=nonsense&project=p1");
    expect(f.view).toBe("kanban");
    expect(f.project).toBe("p1");
  });

  it("treats an empty value as absent", () => {
    expect(filtersFromSearch("?project=&tag=").project).toBe("all");
  });
});

describe("searchFromFilters", () => {
  it("is empty when nothing is filtered", () => {
    // Not "?view=list&project=all&…" — that tells the reader nothing and
    // buries the filter that is actually set.
    expect(searchFromFilters(BOARD_DEFAULTS)).toBe("");
  });

  it("carries only what differs from the default", () => {
    expect(searchFromFilters({ ...BOARD_DEFAULTS, project: "p1" })).toBe("?project=p1");
  });

  it("orders keys the same way every time", () => {
    // `view` has to be a NON-default one to appear at all, which is the
    // point of the rule above it.
    const a: BoardFilters = { ...BOARD_DEFAULTS, status: "blocked", view: "list", project: "p1" };
    expect(searchFromFilters(a)).toBe("?view=list&project=p1&status=blocked");
  });

  it("round-trips", () => {
    const f: BoardFilters = {
      view: "calendar", project: "p1", epic: "none",
      assignee: "claude", tag: "seo", status: "needs_review",
    };
    expect(filtersFromSearch(searchFromFilters(f))).toEqual(f);
  });
});

describe("boardLink", () => {
  it("is the bare board with no scope", () => {
    expect(boardLink()).toBe("/admin/tasks");
  });

  it("scopes to a project, which is what the project page links to", () => {
    expect(boardLink({ project: "p1" })).toBe("/admin/tasks?project=p1");
  });

  it("scopes to a project and a status, for 'see all 7 blocked'", () => {
    expect(boardLink({ project: "p1", status: "blocked" }))
      .toBe("/admin/tasks?project=p1&status=blocked");
  });
});
