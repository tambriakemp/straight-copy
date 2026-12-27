// Brief text, and the task references a brief row carries.
//
// These used to link every "CRE-335" to its card on the external board.
// There is no such board now, and our own tasks are keyed by uuid rather
// than by a short identifier, so there is nothing to link an id TO — a
// link that resolves nowhere is worse than plain text.
//
// The two components stay as the seam rather than being inlined at five
// call sites: if task deep-links are ever wanted (`/admin/tasks?task=…`),
// this is the one file that changes.
import { refChips, textSegments } from "@/lib/issueLinks";

/** Brief text, as written. */
export function LinkifiedText({ text }: { text: string | null | undefined }) {
  if (!text) return null;
  return <>{textSegments(text)}</>;
}

/** A `task_ids`-style array as small monospace chips. Unlinked — they say
 *  which work a row is about, which is the half that still means something. */
export function IssueRefChips({ ids, className = "ref" }: { ids: string[]; className?: string }) {
  if (!ids.length) return null;
  return (
    <>
      {refChips(ids).map((chip, i) => (
        <span key={i} className={className}>{chip}</span>
      ))}
    </>
  );
}
