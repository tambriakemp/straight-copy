// One task — design/projects-mock.html, state 3.
//
// A BODY, not a page, because it is rendered in two places: as a modal
// over the board, which is how Bree works (open it, change it, close it,
// stay where you were), and as a page of its own so a task still has a
// URL an agent can point at.
//
// It was a side sheet first, then a page. The sheet was too narrow for
// the properties and the comments together; the page was the other
// mistake — it took you off the board to change a due date and gave you
// the browser's back button to find your way home. A modal over the board
// is what this always wanted to be.
//
// Almost nothing here is new data. Every property in the grid is a column
// project_tasks already had; comments, attachments and activity have had
// their own tables for months. The only genuinely new thing on this page
// is the Fields section.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle, CalendarDays, Check, Clock, Flag, Hash, Image, Link2,
  Plus, Tag, Target, Trash2, User, X,
} from "lucide-react";
import DeleteTaskDialog from "./DeleteTaskDialog";
import {
  tasksApi, STATUS_LABELS, TASK_STATUSES, PRIORITIES,
  TASK_SIZES, type Task, type Epic, type ProjectLookup, type TaskComment,
  type AcceptanceCriterion, type TaskStatus, type TaskPriority, type AssigneeKind,
  type TaskSize,
} from "./tasksApi";
import {
  fieldRows, fieldView, percentOf, scopeLabel, useTaskFields,
} from "@/lib/taskFields";
import { initials, tintFor } from "@/lib/calendarEvents";

const ASSIGNEES: { value: AssigneeKind; label: string }[] = [
  { value: "unassigned", label: "Unassigned" },
  { value: "admin", label: "Bree" },
  { value: "claude", label: "Claude" },
  { value: "ara", label: "Ara" },
  { value: "auto", label: "Automation" },
  { value: "agency", label: "Agency" },
  { value: "client", label: "Client" },
];

// The board's own STATUS_COLORS are raw hsl() strings for inline styles.
// This page uses the admin chip classes instead, so the mapping is to a
// tone name rather than a colour — which also means a theme change moves
// these with everything else.
const STATUS_TONE: Record<TaskStatus, string> = {
  backlog: "gray",
  ready_for_claude: "blue",
  in_progress: "amber",
  needs_review: "violet",
  blocked: "red",
  complete: "green",
};
const PRIORITY_TONE: Record<TaskPriority, string> = {
  low: "gray", normal: "gray", high: "amber", urgent: "red",
};
const chipTone = (status: TaskStatus) => STATUS_TONE[status] ?? "gray";

function Prop({ icon, label, children }: {
  icon: React.ReactNode; label: string; children: React.ReactNode;
}) {
  return (
    <div className="cv-prop">
      <span className="cv-prop__l">{icon}{label}</span>
      <span className="cv-prop__v">{children}</span>
    </div>
  );
}

/** A comment, from a person or an agent.
 *
 *  The tint and the chip are the only difference, and that is the whole
 *  design: you need to know whether a person or an agent said it — you do
 *  not need a second feed to read. */
function Comment({ comment }: { comment: TaskComment }) {
  const name = comment.author_name || "Someone";
  // An agent comment is one with no human behind it. The board's own
  // writers (Nicole, Camille, Claude) post with author_user_id null.
  const isAgent = !comment.author_user_id;
  const when = new Date(comment.created_at);
  const body = comment.body ?? "";
  return (
    <div className={`cv-cmt${isAgent ? " cv-cmt--agent" : ""}`}>
      <div className="cv-cmt__av" style={{ background: tintFor(name) }}>{initials(name)}</div>
      <div className="cv-cmt__b">
        <div className="cv-cmt__h">
          <span className="cv-cmt__n">{name}</span>
          {isAgent ? <span className="cv-agchip">Agent</span> : null}
          <span className="cv-cmt__w">
            {when.toLocaleDateString(undefined, { day: "numeric", month: "short" })}
          </span>
        </div>
        <div className="cv-cmt__t">
          {body.split(/(@[\w-]+)/g).map((part, i) =>
            part.startsWith("@")
              ? <span className="cv-mention" key={i}>{part}</span>
              : <span key={i}>{part}</span>)}
        </div>
      </div>
    </div>
  );
}

export default function TaskDetailBody({ taskId: id, onClose }: {
  taskId: string | undefined;
  /** Given in the modal. Its presence is what puts a close button in the
   *  top row — the page has the nav and the crumb to get back with. */
  onClose?: () => void;
}) {

  const [task, setTask] = useState<Task | null>(null);
  const [epics, setEpics] = useState<Epic[]>([]);
  const [projects, setProjects] = useState<ProjectLookup[]>([]);
  const [siblings, setSiblings] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string | null>(null);

  const [comments, setComments] = useState<TaskComment[]>([]);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [showEmpty, setShowEmpty] = useState(false);
  const [newCriterion, setNewCriterion] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      // No single-task endpoint on project-tasks, and adding one would
      // mean a Lovable deploy before this page worked at all. The board
      // already loads the whole set on /admin/tasks, so this is a cost
      // the app was already paying.
      const { tasks, epics: eps, projects: projs } = await tasksApi.listAll();
      const found = tasks.find((t) => t.id === id) ?? null;
      setTask(found);
      setEpics(eps);
      setProjects(projs);
      setSiblings(tasks.filter((t) => t.parent_task_id === id));
      setFailed(found ? null : "No such task.");
    } catch (e) {
      setFailed(e instanceof Error ? e.message : String(e));
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!id) return;
    void tasksApi.listComments(id)
      .then(({ comments: c }) => setComments(c))
      .catch(() => { /* the page is still readable without them */ });
  }, [id]);

  const project = projects.find((p) => p.id === task?.client_project_id) ?? null;
  const epic = epics.find((e) => e.id === task?.epic_id) ?? null;

  const { defs, values, notMigrated: noFields, setValue } =
    useTaskFields(id, task?.client_project_id ?? null);
  const rows = useMemo(
    () => fieldRows(defs, values, task?.client_project_id ?? null),
    [defs, values, task?.client_project_id]);
  const view = fieldView(rows, showEmpty);

  /** Every edit goes through here: optimistic locally, then the API, and
   *  back to the server's copy so a rejected change does not linger on
   *  screen looking saved. */
  const patch = useCallback(async (p: Partial<Task>) => {
    if (!task) return;
    const before = task;
    setTask({ ...task, ...p });
    try {
      const { task: saved } = await tasksApi.update(task.id, p);
      setTask(saved);
    } catch (e) {
      setTask(before);
      toast.error(e instanceof Error ? e.message : "Could not save that.");
    }
  }, [task]);

  const toggleCriterion = (c: AcceptanceCriterion) => {
    if (!task) return;
    void patch({
      acceptance_criteria: (task.acceptance_criteria ?? []).map((x) =>
        x.id === c.id ? { ...x, done: !x.done } : x),
    });
  };

  const addCriterion = () => {
    const text = newCriterion.trim();
    if (!task || !text) return;
    setNewCriterion("");
    void patch({
      acceptance_criteria: [
        ...(task.acceptance_criteria ?? []),
        { id: crypto.randomUUID(), text, done: false },
      ],
    });
  };

  /** Gone for good, so it asks first. In the modal, closing is what sends
   *  you back to a refreshed board; on the page there is no board behind
   *  it, so it goes to one. */
  const removeTask = async () => {
    if (!task) return;
    setDeleting(true);
    try {
      await tasksApi.remove(task.id);
      setConfirmDelete(false);
      toast.success("Task deleted");
      if (onClose) onClose(); else navigate("/admin/tasks");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete that task.");
    }
    setDeleting(false);
  };

  const post = async () => {
    const body = draft.trim();
    if (!id || !body) return;
    setPosting(true);
    try {
      const mentions = Array.from(body.matchAll(/@([\w-]+)/g)).map((m) => m[1]);
      const { comment } = await tasksApi.addComment(id, body, { mentions });
      setComments((c) => [...c, comment]);
      setDraft("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not post that.");
    }
    setPosting(false);
  };

  if (loading) {
    return <div className="cv-mt"><p className="cv-mt__empty">Loading…</p></div>;
  }
  if (!task) {
    return (
      <div className="cv-mt">
        <p className="cv-mt__empty">
          {failed ?? "No such task."}{" "}
          <Link className="cv-lnk" to="/admin/tasks">Back to the board</Link>
        </p>
      </div>
    );
  }

  // Defensive on purpose. The Task type says these are always arrays and
  // the columns default to '[]', but the board has rows older than those
  // defaults and the edge function passes through whatever it reads — so
  // one null here took the whole page down rather than one row of it.
  const criteria = task.acceptance_criteria ?? [];
  const tags = task.tags ?? [];
  const blockedBy = task.blocked_by ?? [];
  const done = criteria.filter((c) => c.done).length;

  return (
    <div className="cv-mt">
      {/* In the modal only. The page draws its own crumb above this, and
          two of them stacked says the same thing twice — but inside the
          modal there is no page furniture at all, so without this you
          cannot tell which project's task you just opened. */}
      {onClose && project ? (
        <div className="cv-crumb">
          <Link to={`/admin/clients/${project.client_id}/projects/${project.id}`}>
            {project.name}
          </Link>
          {" › "}<span>Task</span>
        </div>
      ) : null}
        <div className="cv-tsplit">
          <div className="cv-tmain">
            <div className="cv-trow">
              <span className="cv-tkind"><Target size={13} />{task.parent_task_id ? "Subtask" : "Task"}</span>
              <button
                type="button" className="cv-icb" title="Copy link"
                onClick={() => {
                  void navigator.clipboard?.writeText(
                    `${window.location.origin}/admin/tasks/${task.id}`);
                  toast.success("Link copied");
                }}
              >
                <Link2 size={14} />
              </button>
              <button
                type="button" className="cv-icb cv-icb--danger" title="Delete task"
                aria-label="Delete task" style={{ marginLeft: 0 }}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={14} />
              </button>
              {onClose && (
                <button type="button" className="cv-icb" title="Close" aria-label="Close"
                  onClick={onClose} style={{ marginLeft: 0 }}>
                  <X size={15} />
                </button>
              )}
            </div>

            <input
              className="cv-ttitle"
              defaultValue={task.name}
              onBlur={(e) => {
                const name = e.target.value.trim();
                if (name && name !== task.name) void patch({ name });
              }}
            />

            <div className="cv-props">
              <Prop icon={<Clock size={13} />} label="Status">
                <select
                  className="cv-prop__sel" value={task.status}
                  onChange={(e) => void patch({ status: e.target.value as TaskStatus })}
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                  ))}
                </select>
                <span className={`cv-chip cv-chip--${chipTone(task.status)}`}>
                  {STATUS_LABELS[task.status]}
                </span>
              </Prop>

              <Prop icon={<User size={13} />} label="Assignee">
                <select
                  className="cv-prop__sel" value={task.assignee_kind}
                  onChange={(e) => void patch({ assignee_kind: e.target.value as AssigneeKind })}
                >
                  {ASSIGNEES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
                {task.assignee_kind === "ara" ? <span className="cv-asg cv-asg--ara">Ara</span> : null}
              </Prop>

              <Prop icon={<CalendarDays size={13} />} label="Due">
                <input
                  className="cv-prop__in" type="date"
                  value={task.due_date ?? ""}
                  onChange={(e) => void patch({ due_date: e.target.value || null })}
                />
              </Prop>

              <Prop icon={<Flag size={13} />} label="Priority">
                <select
                  className="cv-prop__sel" value={task.priority}
                  style={{ color: `var(--cv-tone-${PRIORITY_TONE[task.priority] ?? "gray"}-fg)`, fontWeight: 600 }}
                  onChange={(e) => void patch({ priority: e.target.value as TaskPriority })}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>
                  ))}
                </select>
              </Prop>

              <Prop icon={<Hash size={13} />} label="Epic">
                <select
                  className="cv-prop__sel" value={task.epic_id ?? ""}
                  onChange={(e) => void patch({ epic_id: e.target.value || null })}
                >
                  <option value="">None</option>
                  {epics
                    .filter((e) => e.client_project_id === task.client_project_id)
                    .map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
                {epic ? <span className="cv-pill">{epic.name}</span> : null}
              </Prop>

              <Prop icon={<Tag size={13} />} label="Tags">
                {tags.length
                  ? tags.map((t) => <span className="cv-chip cv-chip--gray" key={t}>{t}</span>)
                  : <span className="cv-prop__e">Empty</span>}
              </Prop>

              <Prop icon={<AlertTriangle size={13} />} label="Blocked by">
                {blockedBy.length || task.manual_prereqs ? (
                  <>
                    {task.manual_prereqs
                      ? <span className="cv-pill cv-pill--red">{task.manual_prereqs}</span> : null}
                    {blockedBy.length
                      ? <span className="cv-pill cv-pill--red">{blockedBy.length} task(s)</span>
                      : null}
                  </>
                ) : <span className="cv-prop__e">Nothing</span>}
              </Prop>

              <Prop icon={<Clock size={13} />} label="Size">
                <select
                  className="cv-prop__sel" value={task.size ?? ""}
                  onChange={(e) => void patch({ size: (e.target.value || null) as TaskSize | null })}
                >
                  <option value="">—</option>
                  {TASK_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Prop>

              <Prop icon={<Link2 size={13} />} label="URL">
                {task.url
                  ? <a className="cv-lnk" href={task.url} target="_blank" rel="noreferrer">Open ↗</a>
                  : <span className="cv-prop__e">Empty</span>}
              </Prop>

              <Prop icon={<Image size={13} />} label="Design">
                {task.design_url
                  ? <a className="cv-lnk" href={task.design_url} target="_blank" rel="noreferrer">Open ↗</a>
                  : <span className="cv-prop__e">Empty</span>}
              </Prop>
            </div>

            <section className="cv-tsec">
              <div className="cv-tsec__h"><span className="cv-tsec__t">Description</span></div>
              <textarea
                className="cv-mt__ta" rows={5}
                defaultValue={task.description ?? ""}
                placeholder="What this is, and what done looks like…"
                onBlur={(e) => {
                  const description = e.target.value;
                  if (description !== (task.description ?? "")) void patch({ description });
                }}
              />
            </section>

            <section className="cv-tsec">
              <div className="cv-tsec__h">
                <span className="cv-tsec__t">Acceptance criteria</span>
                <span className="cv-tsec__n">{done} / {criteria.length}</span>
              </div>
              {criteria.map((c) => (
                <button
                  type="button" className="cv-ac" key={c.id}
                  onClick={() => toggleCriterion(c)}
                >
                  <span className={`cv-ac__box${c.done ? " cv-ac__box--on" : ""}`}>
                    {c.done ? <Check size={10} /> : null}
                  </span>
                  <span className={`cv-ac__t${c.done ? " cv-ac__t--done" : ""}`}>{c.text}</span>
                </button>
              ))}
              <div className="cv-ac cv-ac--new">
                <span className="cv-ac__box" />
                <input
                  className="cv-ac__in"
                  placeholder="What has to be true for this to be done…"
                  value={newCriterion}
                  onChange={(e) => setNewCriterion(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") addCriterion(); }}
                />
                <button type="button" className="cv-ghost" onClick={addCriterion}>Add</button>
              </div>
            </section>

            <section className="cv-tsec">
              <div className="cv-tsec__h">
                <span className="cv-tsec__t">Fields</span>
                <span className="cv-tsec__n">optional</span>
              </div>
              {noFields ? (
                <p className="cv-mt__hint" style={{ margin: 0 }}>
                  The task_field_defs tables are not there yet — run the migration and this fills in.
                </p>
              ) : rows.length === 0 ? (
                <p className="cv-mt__hint" style={{ margin: 0 }}>
                  No custom fields defined yet.
                </p>
              ) : (
                <>
                  {view.shown.map(({ def, value, display }) => {
                    const pct = percentOf(def, value);
                    return (
                      <div className="cv-fld" key={def.id}>
                        <span className="cv-fld__l">
                          {def.label}
                          <span className={`cv-fld__scope cv-fld__scope--${def.scope}`}>
                            {scopeLabel(def)}
                          </span>
                        </span>
                        <span className="cv-fld__v">
                          {def.kind === "select" ? (
                            <select
                              className="cv-prop__sel" value={String(value ?? "")}
                              onChange={(e) => void setValue(def.id, e.target.value || null)}
                            >
                              <option value="">—</option>
                              {def.options.map((o) => <option key={o} value={o}>{o}</option>)}
                            </select>
                          ) : def.kind === "boolean" ? (
                            <select
                              className="cv-prop__sel" value={value === true ? "yes" : value === false ? "no" : ""}
                              onChange={(e) => void setValue(def.id,
                                e.target.value === "" ? null : e.target.value === "yes")}
                            >
                              <option value="">—</option>
                              <option value="yes">Yes</option>
                              <option value="no">No</option>
                            </select>
                          ) : pct !== null ? (
                            <>
                              <span className="cv-fldprog"><i style={{ width: `${pct}%` }} /></span>
                              {display}
                            </>
                          ) : (
                            <input
                              className="cv-prop__in"
                              type={def.kind === "number" || def.kind === "percent" ? "number"
                                : def.kind === "date" ? "date" : "text"}
                              defaultValue={String(value ?? "")}
                              placeholder="Empty"
                              onBlur={(e) => void setValue(def.id, e.target.value || null)}
                            />
                          )}
                        </span>
                      </div>
                    );
                  })}
                  {view.emptyCount > 0 ? (
                    <div style={{ padding: "9px 2px" }}>
                      <button type="button" className="cv-lnk" onClick={() => setShowEmpty((v) => !v)}>
                        {showEmpty
                          ? `Hide ${view.emptyCount} empty field${view.emptyCount === 1 ? "" : "s"}`
                          : `Show ${view.emptyCount} empty field${view.emptyCount === 1 ? "" : "s"}`}
                      </button>
                    </div>
                  ) : null}
                </>
              )}
            </section>

            <section className="cv-tsec">
              <div className="cv-tsec__h">
                <span className="cv-tsec__t">Subtasks</span>
                <span className="cv-tsec__n">{siblings.length}</span>
              </div>
              {siblings.length ? siblings.map((s) => (
                <Link className="cv-ac" to={`/admin/tasks/${s.id}`} key={s.id}>
                  <span className={`cv-ac__box${s.status === "complete" ? " cv-ac__box--on" : ""}`}>
                    {s.status === "complete" ? <Check size={10} /> : null}
                  </span>
                  <span className="cv-ac__t">{s.name}</span>
                  <span className={`cv-chip cv-chip--${chipTone(s.status)}`}>
                    {STATUS_LABELS[s.status]}
                  </span>
                </Link>
              )) : <p className="cv-mt__hint" style={{ margin: 0 }}>None.</p>}
            </section>
          </div>

          {/* COMMENTS */}
          <aside className="cv-cmts">
            <div className="cv-cmts__h">
              <span className="cv-cmts__t">Comments</span>
              <span className="cv-cmts__m">· {comments.length}</span>
            </div>
            <div className="cv-cmts__b">
              {comments.length === 0 ? (
                <p className="cv-mt__hint" style={{ padding: "4px 2px" }}>
                  Nothing yet. Mention an agent below to hand this over.
                </p>
              ) : comments.map((c) => <Comment comment={c} key={c.id} />)}
            </div>
            <div className="cv-cmts__f">
              <div className="cv-cbox">
                <textarea
                  rows={2}
                  value={draft}
                  placeholder="Mention @claude-code to hand this over…"
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void post();
                  }}
                />
                <div className="cv-cbox__r">
                  <button
                    type="button" className="cv-csend"
                    disabled={!draft.trim() || posting}
                    onClick={() => void post()}
                    title="Post (⌘↵)"
                  >
                    <Plus size={14} style={{ transform: "rotate(45deg)" }} />
                  </button>
                </div>
              </div>
            </div>
          </aside>
      </div>
      <DeleteTaskDialog
        open={confirmDelete} taskName={task.name} busy={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void removeTask()}
      />
    </div>
  );
}
