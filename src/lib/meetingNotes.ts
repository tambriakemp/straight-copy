// A meeting's transcript, its summary, and what came out of it.
//
// The summary arrives as jsonb written by a model. Everything below the
// types treats it as untrusted shape rather than a parsed object: a
// missing `sections`, a bullet that is a bare string, a key point with no
// tag. None of that should white-screen the page, and none of it should
// be invented either — a section with no heading is dropped, not given a
// placeholder one, because a heading is the whole point of this format.

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isMissingRelation } from "@/lib/missingColumn";

export interface SummaryBullet { label: string; text: string }
export interface SummarySection { heading: string; framing: string; bullets: SummaryBullet[] }
export interface KeyPoint { title: string; detail: string; tag: string }

export interface MeetingSummary {
  headline: string;
  keyPoints: KeyPoint[];
  sections: SummarySection[];
}

export interface ActionItem {
  id: string;
  text: string;
  owner: string;
  due: string;
  /** Set once it has been pushed to project_tasks — which is what stops
   *  the same item landing on the board twice. */
  task_id: string | null;
}

export interface MeetingNote {
  event_id: string;
  transcript: string | null;
  transcript_source: string | null;
  transcript_added_at: string | null;
  summary: MeetingSummary | null;
  summary_model: string | null;
  summarised_at: string | null;
  summary_error: string | null;
  action_items: ActionItem[];
  notes: string | null;
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** The model's output, made safe to render.
 *
 *  Anything without the part that carries the meaning is dropped rather
 *  than patched: a section is its heading, a bullet is its text. A
 *  placeholder here would look like content and say nothing. */
export function normaliseSummary(raw: unknown): MeetingSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;

  const keyPoints: KeyPoint[] = (Array.isArray(o.key_points) ? o.key_points : [])
    .map((k) => {
      const p = (k ?? {}) as Record<string, unknown>;
      return { title: str(p.title), detail: str(p.detail), tag: str(p.tag) };
    })
    .filter((k) => k.title.length > 0);

  const sections: SummarySection[] = (Array.isArray(o.sections) ? o.sections : [])
    .map((s) => {
      const sec = (s ?? {}) as Record<string, unknown>;
      const bullets: SummaryBullet[] = (Array.isArray(sec.bullets) ? sec.bullets : [])
        .map((b) => {
          // A model that answers with plain strings instead of objects is
          // still answering; take the string as the text.
          if (typeof b === "string") return { label: "", text: b.trim() };
          const bu = (b ?? {}) as Record<string, unknown>;
          return { label: str(bu.label), text: str(bu.text) };
        })
        .filter((b) => b.text.length > 0);
      return { heading: str(sec.heading), framing: str(sec.framing), bullets };
    })
    .filter((s) => s.heading.length > 0);

  const headline = str(o.headline);
  if (!headline && !sections.length && !keyPoints.length) return null;
  return { headline, keyPoints, sections };
}

export function normaliseActionItems(raw: unknown): ActionItem[] {
  return (Array.isArray(raw) ? raw : [])
    .map((i) => {
      const o = (i ?? {}) as Record<string, unknown>;
      return {
        id: str(o.id) || crypto.randomUUID(),
        text: str(o.text),
        owner: str(o.owner),
        due: str(o.due),
        task_id: typeof o.task_id === "string" ? o.task_id : null,
      };
    })
    .filter((i) => i.text.length > 0);
}

export type SummaryState = "no-transcript" | "ready-to-summarise" | "summarised" | "failed";

/** Where this meeting is, in one word, so the page and its tab badge
 *  never disagree about what it is showing. */
export function summaryState(note: MeetingNote | null): SummaryState {
  if (!note?.transcript || note.transcript.trim().length < 200) return "no-transcript";
  if (note.summary) return "summarised";
  if (note.summary_error) return "failed";
  return "ready-to-summarise";
}

/** Roughly how long a transcript takes to read aloud, which is a better
 *  guide to whether it is the whole call than a character count. */
export function transcriptLength(transcript: string | null): string {
  const words = (transcript ?? "").trim().split(/\s+/).filter(Boolean).length;
  if (!words) return "empty";
  if (words < 1000) return `${words} words`;
  return `${(words / 1000).toFixed(1)}k words · about ${Math.round(words / 150)} min spoken`;
}

// ------------------------------------------------------------------ hook

interface RawNote extends Omit<MeetingNote, "summary" | "action_items"> {
  summary: unknown;
  action_items: unknown;
}

const COLUMNS = "event_id, transcript, transcript_source, transcript_added_at, summary,"
  + " summary_model, summarised_at, summary_error, action_items, notes";

export interface MeetingNoteState {
  note: MeetingNote | null;
  notMigrated: boolean;
  loading: boolean;
  reload: () => void;
}

export function useMeetingNote(eventId: string | undefined): MeetingNoteState {
  const [note, setNote] = useState<MeetingNote | null>(null);
  const [notMigrated, setNotMigrated] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!eventId) { setLoading(false); return; }
    setLoading(true);
    const { data, error } = await (supabase as unknown as {
      from: (t: string) => {
        select: (c: string) => {
          eq: (c: string, v: string) => {
            maybeSingle: () => Promise<{
              data: RawNote | null; error: { code?: string; message?: string } | null;
            }>;
          };
        };
      };
    }).from("meeting_notes").select(COLUMNS).eq("event_id", eventId).maybeSingle();

    if (isMissingRelation(error)) {
      setNotMigrated(true);
      setNote(null);
      setLoading(false);
      return;
    }
    setNotMigrated(false);
    setNote(data ? {
      ...data,
      summary: normaliseSummary(data.summary),
      action_items: normaliseActionItems(data.action_items),
    } : null);
    setLoading(false);
  }, [eventId]);

  useEffect(() => { void load(); }, [load]);

  return { note, notMigrated, loading, reload: () => { void load(); } };
}
