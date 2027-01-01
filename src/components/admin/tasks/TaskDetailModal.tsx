// A task, over the board.
//
// This is how Bree works: open a task, change something, close it, and
// still be looking at the lane you were looking at. A full page made that
// a navigation in each direction and handed her the browser's back button
// to find the way home, which is the thing a board is for.
//
// Deliberately NOT the shadcn Dialog. That traps focus and closes on any
// outside pointerdown, and this panel is full of native selects and date
// inputs whose dropdowns render outside it — on some platforms that
// counts as outside, so picking a status would shut the task. A plain
// overlay with an explicit backdrop handler has neither problem.
//
// The task still has its own URL at /admin/tasks/:id. This does not
// replace that, it just stops it being the only way in.

import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import TaskDetailBody from "./TaskDetailBody";

export default function TaskDetailModal({ taskId, onClose }: {
  taskId: string | null;
  onClose: () => void;
}) {
  // Escape closes it, and the page behind it stops scrolling — without
  // that, a wheel over the backdrop scrolls the board under the task,
  // which is disorienting enough to feel like a bug.
  useEffect(() => {
    if (!taskId) return;
    // The delete confirmation sits on top of this and takes Escape first
    // (it stops the event), so one key press never closes both.
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [taskId, onClose]);

  if (!taskId) return null;

  return (
    <div
      className="cv-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Task"
      // Only a click that both starts AND ends on the backdrop closes it.
      // A drag that began inside — selecting the description, resizing the
      // textarea — ends up here on mouseup and would otherwise throw away
      // what you were in the middle of.
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="cv-modal__panel">
        <div className="cv-modal__body">
          <TaskDetailBody taskId={taskId} onClose={onClose} />
        </div>
        <Link className="cv-modal__full" to={`/admin/tasks/${taskId}`}>
          Open as a page <ExternalLink size={11} />
        </Link>
      </div>
    </div>
  );
}
