// "Delete this task?" — asked in three places, so it lives in one.
//
// Not the shadcn AlertDialog. That renders at z-50, and the place this is
// most often asked from is the task modal, which sits at 90: the question
// would open underneath the thing it is about. It also matches the modal's
// own reasoning — a plain overlay, with its own Escape handling.

import { useEffect, useRef } from "react";

export default function DeleteTaskDialog({ open, taskName, busy, onCancel, onConfirm }: {
  open: boolean;
  taskName?: string | null;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // Focus lands on Cancel, so Enter on a freshly opened dialog never
    // deletes anything.
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Capture phase and stopped dead: the task modal behind this also
      // listens for Escape, and one key press must not close both.
      e.stopImmediatePropagation();
      if (!busy) onCancel();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="cv-confirm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="cv-delete-task-title"
      aria-describedby="cv-delete-task-desc"
      onMouseDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="cv-confirm__panel">
        <h2 className="cv-confirm__t" id="cv-delete-task-title">Delete this task?</h2>
        <p className="cv-confirm__d" id="cv-delete-task-desc">
          {taskName ? <><b>{taskName}</b> — </> : null}This can't be undone.
        </p>
        <div className="cv-confirm__f">
          <button type="button" className="cv-confirm__btn" ref={cancelRef}
            disabled={busy} onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="cv-confirm__btn cv-confirm__btn--danger"
            disabled={busy} onClick={onConfirm}>
            {busy ? "Deleting…" : "Delete task"}
          </button>
        </div>
      </div>
    </div>
  );
}
