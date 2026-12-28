// One meeting — design/meetings-mock.html, states 3 and 4.
//
// The mock's in-the-meeting view assumes a bot on the call writing a
// transcript as it goes. There is no bot. What there IS, every time, is a
// recording Bree already has: Plaud, Zoom's own, a phone in the middle of
// the table. So the live transcript pane becomes a paste box, and
// everything downstream of it — the summary, its key points, the action
// items — is exactly the mock.
//
// That is not a lesser version of the feature. The bot was always the
// expensive, fragile half; the summary was the half worth having, and it
// works the moment a transcript exists however it got here.
//
// The one rule this page keeps: nothing a model wrote reaches the agency
// board on its own. Action items land here first, with a button.

import { useCallback, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import AdminLayout from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import {
  ArrowLeft, ExternalLink, Loader2, MapPin, Plus, Sparkles, Users, Video,
} from "lucide-react";
import {
  attendeeNames, cleanLocation, durationLabel, eventEnd, eventStart, initials,
  rangeLabel, tintFor, useCalendarEvent, type CalendarEvent,
} from "@/lib/calendarEvents";
import {
  summaryState, transcriptLength, useMeetingNote, type ActionItem,
} from "@/lib/meetingNotes";
import { useClientDirectory } from "@/lib/useClientDirectory";

type Tab = "call" | "summary";

/** Anything the browser writes to meeting_notes. The row may not exist
 *  yet — the first paste creates it — so every write is an upsert. */
async function saveNote(eventId: string, patch: Record<string, unknown>) {
  return await (supabase as unknown as {
    from: (t: string) => {
      upsert: (v: Record<string, unknown>, o: { onConflict: string }) =>
        Promise<{ error: { message: string } | null }>;
    };
  }).from("meeting_notes").upsert(
    { event_id: eventId, ...patch, updated_at: new Date().toISOString() },
    { onConflict: "event_id" },
  );
}

function Attendees({ event }: { event: CalendarEvent }) {
  const people = event.attendees.filter((a) => a.name || a.email);
  if (!people.length) {
    return <p className="cv-mt__empty">Nobody else was invited — or the calendar did not say.</p>;
  }
  return (
    <ul className="cv-mt__people">
      {people.map((p, i) => {
        const name = p.name?.trim() || p.email?.split("@")[0] || "Someone";
        return (
          <li key={`${p.email ?? name}-${i}`}>
            <i style={{ background: tintFor(name) }}>{initials(name)}</i>
            <div style={{ minWidth: 0 }}>
              <div className="cv-mt__pname">{name}</div>
              {p.email ? <div className="cv-mt__pmail">{p.email}</div> : null}
            </div>
            {p.status && p.status !== "none" && p.status !== "needsAction" ? (
              <span className={`cv-chip cv-chip--${p.status === "declined" ? "red" : p.status === "accepted" ? "green" : "gray"}`}>
                {p.status === "accepted" ? "Yes" : p.status === "declined" ? "No" : "Maybe"}
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export default function MeetingDetail() {
  const { id } = useParams<{ id: string }>();
  const { event, notMigrated: noEvents, loading } = useCalendarEvent(id);
  const { note, notMigrated: noNotes, loading: noteLoading, reload: reloadNote } = useMeetingNote(id);
  const { clients, projectsByClient } = useClientDirectory();

  const [tab, setTab] = useState<Tab>("call");
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState<"saving" | "summarising" | null>(null);
  const [pushing, setPushing] = useState<string | null>(null);

  const state = summaryState(note);
  // The box shows the draft while it is being edited and the stored
  // transcript otherwise, so a reload does not quietly discard typing.
  const transcript = draft ?? note?.transcript ?? "";
  const dirty = draft !== null && draft !== (note?.transcript ?? "");

  const projectOptions = useMemo(() => {
    const out: { id: string; label: string }[] = [];
    for (const c of clients) {
      for (const p of projectsByClient.get(c.id) ?? []) {
        out.push({ id: p.id, label: `${c.business_name ?? "Client"} — ${p.name}` });
      }
    }
    return out.sort((a, b) => a.label.localeCompare(b.label));
  }, [clients, projectsByClient]);

  const saveTranscript = useCallback(async () => {
    if (!id) return;
    setBusy("saving");
    const { error } = await saveNote(id, {
      transcript: draft ?? "",
      transcript_source: "paste",
      transcript_added_at: new Date().toISOString(),
    });
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    setDraft(null);
    reloadNote();
    toast.success("Transcript saved");
  }, [id, draft, reloadNote]);

  const summarise = useCallback(async () => {
    if (!id) return;
    setBusy("summarising");
    const { data, error } = await supabase.functions.invoke("meeting-summarise", {
      body: { event_id: id },
    });
    const out = data as { error?: string; action_items?: number } | null;
    setBusy(null);
    if (error || out?.error) {
      toast.error(out?.error ?? error?.message ?? "Could not summarise this meeting.");
      reloadNote();
      return;
    }
    reloadNote();
    setTab("summary");
    toast.success("Summarised", {
      description: out?.action_items
        ? `${out.action_items} action item${out.action_items === 1 ? "" : "s"} found`
        : "No action items — nobody committed to anything.",
    });
  }, [id, reloadNote]);

  const linkProject = useCallback(async (projectId: string) => {
    if (!id) return;
    const client = projectId
      ? clients.find((c) => (projectsByClient.get(c.id) ?? []).some((p) => p.id === projectId))
      : null;
    const { error } = await (supabase as unknown as {
      from: (t: string) => {
        update: (v: Record<string, unknown>) => {
          eq: (c: string, v: string) => Promise<{ error: { message: string } | null }>;
        };
      };
    }).from("calendar_events").update({
      client_project_id: projectId || null,
      client_id: client?.id ?? null,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success(projectId ? "Linked to the project" : "Unlinked");
    window.location.reload();
  }, [id, clients, projectsByClient]);

  /** One action item onto the board.
   *
   *  Needs a project, and says so rather than guessing one. An action
   *  item filed against the wrong client is worse than one left here:
   *  this is work somebody will pick up. */
  const toBoard = useCallback(async (item: ActionItem) => {
    if (!id || !event) return;
    const projectId = event.client_project_id;
    if (!projectId) {
      toast.error("Link this meeting to a project first", {
        description: "Action items go onto that project's board.",
      });
      return;
    }
    setPushing(item.id);
    const { data, error } = await (supabase as unknown as {
      from: (t: string) => {
        insert: (v: Record<string, unknown>) => {
          select: (c: string) => {
            single: () => Promise<{ data: { id: string } | null; error: { message: string } | null }>;
          };
        };
      };
    }).from("project_tasks").insert({
      client_project_id: projectId,
      name: item.text.slice(0, 180),
      description: [
        `From the meeting "${event.title ?? "Untitled"}"`,
        event.starts_at ? `on ${new Date(event.starts_at).toLocaleString()}` : null,
        item.owner ? `\n\nOwner as named on the call: ${item.owner}` : null,
        item.due ? `\nTiming as said: ${item.due}` : null,
      ].filter(Boolean).join(" "),
      status: "backlog",
    }).select("id").single();

    if (error || !data) {
      setPushing(null);
      toast.error(error?.message ?? "Could not add it to the board.");
      return;
    }
    // Written back so the button cannot be pressed twice into two tasks.
    const next = (note?.action_items ?? []).map((a) =>
      a.id === item.id ? { ...a, task_id: data.id } : a);
    await saveNote(id, { action_items: next });
    setPushing(null);
    reloadNote();
    toast.success("On the board");
  }, [id, event, note, reloadNote]);

  if (loading || noteLoading) {
    return <AdminLayout><div className="cv-mt"><p className="cv-mt__empty">Loading…</p></div></AdminLayout>;
  }
  if (noEvents || noNotes) {
    return (
      <AdminLayout>
        <div className="cv-mt">
          <p className="cv-mt__empty">
            The meetings tables are not there yet — run the migrations and this page fills in.
          </p>
        </div>
      </AdminLayout>
    );
  }
  if (!event) {
    return (
      <AdminLayout>
        <div className="cv-mt">
          <p className="cv-mt__empty">
            No such meeting. It may have been removed from the calendar.{" "}
            <Link className="cv-lnk" to="/admin/meetings">Back to Meetings</Link>
          </p>
        </div>
      </AdminLayout>
    );
  }

  const start = eventStart(event);
  const end = eventEnd(event);
  const where = cleanLocation(event.location);
  const people = attendeeNames(event);

  return (
    <AdminLayout>
      <div className="cv-mt">
        <Link to="/admin/meetings" className="cv-lnk cv-mt__back">
          <ArrowLeft size={14} /> Meetings
        </Link>

        <header className="cv-mt__head">
          <div style={{ minWidth: 0 }}>
            <h1 className="cv-mt__title">{event.title ?? "Untitled meeting"}</h1>
            <p className="cv-mt__meta">
              {start ? start.toLocaleDateString(undefined, {
                weekday: "long", day: "numeric", month: "long", year: "numeric",
              }) : "No date"}
              {start ? ` · ${rangeLabel(event)}` : ""}
              {end ? ` · ${durationLabel(event)}` : ""}
            </p>
          </div>
          <div className="cv-mt__acts">
            {event.join_url ? (
              <a className="cv-btn cv-btn--join" href={event.join_url} target="_blank" rel="noreferrer">
                <Video size={15} /> Join <ExternalLink size={11} style={{ opacity: 0.55 }} />
              </a>
            ) : null}
            <button
              type="button" className="cv-dash__range"
              disabled={state === "no-transcript" || busy !== null}
              onClick={() => void summarise()}
              title={state === "no-transcript" ? "Add a transcript first" : undefined}
            >
              {busy === "summarising"
                ? <><Loader2 size={15} className="cv-spin" /> Summarising…</>
                : <><Sparkles size={15} /> {state === "summarised" ? "Summarise again" : "Summarise"}</>}
            </button>
          </div>
        </header>

        <div className="cv-tabs">
          <button type="button" className={tab === "call" ? "on" : undefined} onClick={() => setTab("call")}>
            The call
          </button>
          <button type="button" className={tab === "summary" ? "on" : undefined} onClick={() => setTab("summary")}>
            Summary
            {state === "summarised" ? <span className="cnt">ready</span> : null}
            {note?.action_items.length ? <span className="cnt">{note.action_items.length}</span> : null}
          </button>
        </div>

        {tab === "call" ? (
          <div className="cv-mtsplit">
            <div style={{ minWidth: 0 }}>
              <section className="cv-card cv-card-pad">
                <h2 className="cv-mt__h2">Transcript</h2>
                <p className="cv-mt__hint">
                  Paste what Plaud, Zoom or your recorder gave you. Nothing joins the call to
                  write this — and nothing needs to, because you already have it.
                  {note?.transcript ? ` Currently ${transcriptLength(note.transcript)}.` : ""}
                </p>
                <textarea
                  className="cv-mt__ta"
                  value={transcript}
                  placeholder="Paste the transcript here…"
                  onChange={(e) => setDraft(e.target.value)}
                  rows={14}
                />
                <div className="cv-mt__tarow">
                  <button
                    type="button" className="cv-dash__range"
                    disabled={!dirty || busy !== null}
                    onClick={() => void saveTranscript()}
                  >
                    {busy === "saving" ? "Saving…" : dirty ? "Save transcript" : "Saved"}
                  </button>
                  {dirty ? (
                    <button type="button" className="cv-lnk" onClick={() => setDraft(null)}>
                      Discard changes
                    </button>
                  ) : null}
                  {note?.summary_error ? (
                    <span className="cv-mt__err">Last summarise failed: {note.summary_error}</span>
                  ) : null}
                </div>
              </section>

              {event.description ? (
                <section className="cv-card cv-card-pad" style={{ marginTop: 14 }}>
                  <h2 className="cv-mt__h2">From the invite</h2>
                  <p className="cv-mt__desc">{event.description}</p>
                </section>
              ) : null}
            </div>

            <aside className="cv-ctxrail">
              <section>
                <div className="cv-ctx__l"><Users size={14} /> Who was on it</div>
                <Attendees event={event} />
              </section>

              {where || event.join_url ? (
                <section>
                  <div className="cv-ctx__l"><MapPin size={14} /> Where</div>
                  {where ? <p className="cv-mt__p">{where}</p> : null}
                  {event.join_url ? (
                    <a className="cv-lnk" href={event.join_url} target="_blank" rel="noreferrer"
                       style={{ overflowWrap: "anywhere", whiteSpace: "normal" }}>
                      {event.join_url.replace(/^https?:\/\//, "").slice(0, 60)}…
                    </a>
                  ) : null}
                </section>
              ) : null}

              <section>
                <div className="cv-ctx__l">Project</div>
                <p className="cv-mt__hint" style={{ margin: "0 0 7px" }}>
                  Decides where an action item from this call lands on the board.
                </p>
                <select
                  className="cv-select"
                  value={event.client_project_id ?? ""}
                  onChange={(e) => void linkProject(e.target.value)}
                >
                  <option value="">Not linked</option>
                  {projectOptions.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </section>
            </aside>
          </div>
        ) : (
          <div style={{ minWidth: 0 }}>
            {state === "no-transcript" ? (
              <section className="cv-card cv-card-pad">
                <p className="cv-mt__empty">
                  No transcript yet. Paste one on <button type="button" className="cv-lnk"
                  onClick={() => setTab("call")}>The call</button> and this writes itself.
                </p>
              </section>
            ) : !note?.summary ? (
              <section className="cv-card cv-card-pad">
                <p className="cv-mt__empty">
                  {note?.summary_error
                    ? `The last attempt failed: ${note.summary_error}`
                    : "There is a transcript here but no summary yet — press Summarise."}
                </p>
              </section>
            ) : (
              <>
                {note.summary.headline ? (
                  <div className="cv-sum__hl"><p>{note.summary.headline}</p></div>
                ) : null}

                {note.summary.keyPoints.length ? (
                  <section className="cv-kp">
                    <span className="cv-kp__pill">Key points</span>
                    <div className="cv-bento">
                      {note.summary.keyPoints.map((k, i) => (
                        <div className="cv-b" key={`${k.title}-${i}`}>
                          <div className="cv-b__h">
                            <span className="cv-b__t">{k.title}</span>
                            {k.tag ? <span className="cv-b__tag">{k.tag}</span> : null}
                          </div>
                          {k.detail ? <p className="cv-b__d">{k.detail}</p> : null}
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null}

                <section className="cv-sum">
                  {note.summary.sections.map((s, i) => (
                    <div key={`${s.heading}-${i}`}>
                      <h2>{s.heading}</h2>
                      {s.framing ? <p>{s.framing}</p> : null}
                      {s.bullets.length ? (
                        <ul>
                          {s.bullets.map((b, j) => (
                            <li key={j}><i />
                              <span>{b.label ? <b>{b.label} — </b> : null}{b.text}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ))}
                </section>

                <section className="cv-sec" style={{ marginTop: 20 }}>
                  <div className="cv-sec__h">
                    <span className="cv-sec__t">Action items</span>
                    <span className="cv-sec__r">
                      {event.client_project_id ? "Go to the linked project's board" : "Link a project to send these to the board"}
                    </span>
                  </div>
                  <div className="cv-card">
                    {note.action_items.length === 0 ? (
                      <div className="cv-m__empty">
                        <p>None — nobody committed to anything on this call.</p>
                      </div>
                    ) : note.action_items.map((item) => (
                      <div className="cv-sai" key={item.id}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="cv-sai__t">{item.text}</div>
                          {item.owner || item.due ? (
                            <div className="cv-sai__m">
                              {item.owner ? <span>{item.owner}</span> : null}
                              {item.due ? <span>· {item.due}</span> : null}
                            </div>
                          ) : null}
                        </div>
                        {item.task_id ? (
                          <span className="cv-chip cv-chip--green">On the board</span>
                        ) : (
                          <button
                            type="button" className="cv-ai__add"
                            disabled={pushing === item.id}
                            onClick={() => void toBoard(item)}
                          >
                            <Plus size={12} /> {pushing === item.id ? "Adding…" : "Add to board"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                {note.summarised_at ? (
                  <p className="cv-sec__note">
                    Written by {note.summary_model ?? "the model"} from the transcript on{" "}
                    {new Date(note.summarised_at).toLocaleString()}. It can be wrong — the
                    transcript is on The call tab, and Summarise again rewrites this.
                  </p>
                ) : null}
              </>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
