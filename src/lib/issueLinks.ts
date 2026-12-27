// What a brief row's text and task references render as.
//
// This file used to own a known-prefix list, an issue-id regex and a base
// URL for an external board, so that "CRE-335" in any brief section became
// a link to its card. The board is gone and our tasks are keyed by uuid,
// so there is no id to resolve and nothing to link to.
//
// Kept as a module rather than deleted because the brief contract still
// sends these strings and five components still ask what to do with them —
// and because this is where linking would come back if task deep-links are
// ever wanted. Pure, so it stays testable without rendering.

/** Brief text, unchanged. One segment, because nothing is split out of it
 *  any more — the shape is kept so the caller does not change. */
export function textSegments(text: string): string[] {
  return text ? [text] : [];
}

/**
 * A `task_ids`-style array as the chips to print.
 *
 * Entries arrive in a compact form where a bare number inherits the
 * project of the id before it — ["CRE-325", "326", "327"]. Expanded here
 * so a chip reading "326" on its own still says which project it belongs
 * to, which is the only thing those chips were ever for.
 */
export function refChips(ids: string[]): string[] {
  let prefix: string | null = null;
  return ids.map((raw) => {
    const m = raw.match(/^([A-Z]{2,5})-(\d+)$/);
    if (m) { prefix = m[1]; return raw; }
    if (/^\d+$/.test(raw) && prefix) return `${prefix}-${raw}`;
    return raw;
  });
}
