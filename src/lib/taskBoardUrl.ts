// What a board's URL says about the board.
//
// The point of this is that a filtered board becomes a link. "Blocked work
// on the Menovia project" was a thing you could only get to by opening the
// board and setting three dropdowns, which meant it could not be sent to
// anyone, bookmarked, or linked to from a project page.
//
// Pure, and separate from the panel, because the panel is 2,600 lines of
// drag-and-drop that cannot be rendered in a unit test. The mapping between
// a query string and a set of filters is the part worth pinning, so it
// lives where it can be.

export type BoardView = "kanban" | "list" | "calendar";

/** Every filter the board understands, in its URL spelling. */
export interface BoardFilters {
  view: BoardView;
  /** A client_projects id, or "all". Spelled `project` in the URL because
   *  that is what it filters on, whatever the panel's own state calls it. */
  project: string;
  epic: string;
  assignee: string;
  tag: string;
  status: string;
}

export const BOARD_DEFAULTS: BoardFilters = {
  // Kanban. This was list on the reasoning that opening a project cold
  // asks "what is on my plate" — but you open a PROJECT to move its work
  // along, and the lanes are where that happens. Bree asked for the board
  // back. Matches the panel's own default.
  view: "kanban",
  project: "all",
  epic: "all",
  assignee: "all",
  tag: "all",
  status: "all",
};

const VIEWS: BoardView[] = ["kanban", "list", "calendar"];

/**
 * Read filters out of a query string.
 *
 * Anything unrecognised falls back to the default rather than throwing or
 * filtering to nothing: a URL is hand-editable and arrives from old links,
 * and a board showing everything is a better answer to a stale `?view=board`
 * than a board showing nothing.
 */
export function filtersFromSearch(search: string): BoardFilters {
  const q = new URLSearchParams(search);
  const view = q.get("view");
  return {
    view: VIEWS.includes(view as BoardView) ? (view as BoardView) : BOARD_DEFAULTS.view,
    project: q.get("project") || BOARD_DEFAULTS.project,
    epic: q.get("epic") || BOARD_DEFAULTS.epic,
    assignee: q.get("assignee") || BOARD_DEFAULTS.assignee,
    tag: q.get("tag") || BOARD_DEFAULTS.tag,
    status: q.get("status") || BOARD_DEFAULTS.status,
  };
}

/**
 * The query string for a set of filters, with defaults left out.
 *
 * Omitting defaults keeps `/admin/tasks` clean when nothing is filtered —
 * a URL that reads `?view=list&project=all&epic=all&assignee=all&tag=all`
 * tells the reader nothing and makes the one filter that IS set hard to
 * see. Keys come out in a fixed order so the same board always produces
 * the same string, which is what makes it comparable and cacheable.
 */
export function searchFromFilters(f: BoardFilters): string {
  const q = new URLSearchParams();
  (Object.keys(BOARD_DEFAULTS) as (keyof BoardFilters)[]).forEach((k) => {
    if (f[k] !== BOARD_DEFAULTS[k]) q.set(k, String(f[k]));
  });
  const s = q.toString();
  return s ? `?${s}` : "";
}

/** A link to the board, scoped. Used by the project page's board button. */
export function boardLink(partial: Partial<BoardFilters> = {}): string {
  return `/admin/tasks${searchFromFilters({ ...BOARD_DEFAULTS, ...partial })}`;
}
