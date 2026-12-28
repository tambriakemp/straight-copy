// The summary comes back as jsonb written by a model. These are the
// shapes it can plausibly arrive in, and the rule for each is the same:
// drop what has lost the part that carries its meaning, never patch it.
// A section with a placeholder heading looks like content and says
// nothing, and in this format the heading IS the finding.

import { describe, it, expect } from "vitest";
import {
  normaliseActionItems, normaliseSummary, summaryState, transcriptLength,
  type MeetingNote,
} from "@/lib/meetingNotes";

const note = (over: Partial<MeetingNote> = {}): MeetingNote => ({
  event_id: "e1",
  transcript: null,
  transcript_source: null,
  transcript_added_at: null,
  summary: null,
  summary_model: null,
  summarised_at: null,
  summary_error: null,
  action_items: [],
  notes: null,
  ...over,
});

describe("normaliseSummary", () => {
  it("reads the shape the tool produces", () => {
    const out = normaliseSummary({
      headline: "She will not go past $4k this quarter.",
      key_points: [{ title: "Budget is capped", detail: "Said twice.", tag: "Money" }],
      sections: [{
        heading: "Booking integration — the block is on her side",
        framing: "It came up first and ran the longest.",
        bullets: [{ label: "Owner", text: "Her developer has the API key." }],
      }],
    });
    expect(out?.headline).toContain("$4k");
    expect(out?.keyPoints).toHaveLength(1);
    expect(out?.sections[0].bullets[0].label).toBe("Owner");
  });

  it("drops a section with no heading rather than inventing one", () => {
    const out = normaliseSummary({
      headline: "x",
      sections: [
        { heading: "", framing: "f", bullets: [{ label: "a", text: "b" }] },
        { heading: "Real finding", framing: "", bullets: [] },
      ],
    });
    expect(out?.sections.map((s) => s.heading)).toEqual(["Real finding"]);
  });

  it("takes a bare string bullet as its text", () => {
    const out = normaliseSummary({
      headline: "x",
      sections: [{ heading: "H", framing: "", bullets: ["just a sentence", "  "] }],
    });
    expect(out?.sections[0].bullets).toEqual([{ label: "", text: "just a sentence" }]);
  });

  it("drops a key point with no title", () => {
    const out = normaliseSummary({
      headline: "x",
      key_points: [{ title: "", detail: "d", tag: "Risk" }, { title: "Kept", detail: "", tag: "" }],
    });
    expect(out?.keyPoints.map((k) => k.title)).toEqual(["Kept"]);
  });

  it("is null for nothing usable, so the page shows its empty state", () => {
    expect(normaliseSummary(null)).toBeNull();
    expect(normaliseSummary("a string")).toBeNull();
    expect(normaliseSummary({})).toBeNull();
    expect(normaliseSummary({ headline: "", sections: [], key_points: [] })).toBeNull();
  });

  it("survives arrays arriving as something else", () => {
    const out = normaliseSummary({ headline: "x", sections: "nope", key_points: 7 });
    expect(out).toEqual({ headline: "x", keyPoints: [], sections: [] });
  });
});

describe("normaliseActionItems", () => {
  it("keeps the id, so ticking one off survives a reload", () => {
    const out = normaliseActionItems([
      { id: "a1", text: "Send the scope", owner: "Bree", due: "Friday", task_id: null },
    ]);
    expect(out[0].id).toBe("a1");
    expect(out[0].task_id).toBeNull();
  });

  it("keeps the task id, which is what stops a second push to the board", () => {
    expect(normaliseActionItems([{ id: "a", text: "t", task_id: "task-9" }])[0].task_id)
      .toBe("task-9");
  });

  it("drops an item with no text and gives one with no id an id", () => {
    const out = normaliseActionItems([{ text: "  " }, { text: "Real one" }]);
    expect(out).toHaveLength(1);
    expect(out[0].id).toMatch(/.+/);
  });

  it("is an empty list for anything that is not one", () => {
    expect(normaliseActionItems(null)).toEqual([]);
    expect(normaliseActionItems({ text: "x" })).toEqual([]);
  });
});

describe("summaryState", () => {
  const long = "word ".repeat(80); // comfortably over the 200-character floor

  it("has no transcript when there is none, or barely any", () => {
    expect(summaryState(null)).toBe("no-transcript");
    expect(summaryState(note())).toBe("no-transcript");
    expect(summaryState(note({ transcript: "hello" }))).toBe("no-transcript");
  });

  it("is ready once a real transcript is there", () => {
    expect(summaryState(note({ transcript: long }))).toBe("ready-to-summarise");
  });

  it("reports a failure rather than looking unasked", () => {
    expect(summaryState(note({ transcript: long, summary_error: "502 from the gateway" })))
      .toBe("failed");
  });

  it("prefers a summary it has over an error from a previous run", () => {
    expect(summaryState(note({
      transcript: long,
      summary: { headline: "h", keyPoints: [], sections: [] },
      summary_error: "an older failure",
    }))).toBe("summarised");
  });
});

describe("transcriptLength", () => {
  it("counts words, and estimates speech beyond a thousand", () => {
    expect(transcriptLength(null)).toBe("empty");
    expect(transcriptLength("one two three")).toBe("3 words");
    expect(transcriptLength("word ".repeat(1500))).toContain("1.5k words");
    expect(transcriptLength("word ".repeat(1500))).toContain("10 min spoken");
  });
});
