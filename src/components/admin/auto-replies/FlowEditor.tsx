// One flow: what starts it, what gets said, and a box to try it in.
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { igTable } from "@/lib/autoReplies";
import {
  advance, answer, flowProblems, pickFlow, type Flow, type Position, type Step,
} from "../../../../supabase/functions/_shared/instagram/flow";

const KIND_LABEL: Record<Step["kind"], string> = {
  message: "Send a message",
  ask: "Ask, then wait for an answer",
  ask_email: "Ask for their email",
};

const splitWords = (s: string) => s.split(",").map((w) => w.trim()).filter(Boolean);

export default function FlowEditor({ businessId, flow, onDone }: {
  businessId: string; flow: Flow; onDone: (saved: boolean) => void;
}) {
  const [f, setF] = useState<Flow>(flow);
  const [words, setWords] = useState(flow.keywords.join(", "));
  const [replies, setReplies] = useState(flow.public_replies.join("\n"));
  const [busy, setBusy] = useState(false);

  const draft: Flow = useMemo(() => ({
    ...f,
    keywords: splitWords(words),
    public_replies: replies.split("\n").map((r) => r.trim()).filter(Boolean),
  }), [f, words, replies]);
  const problems = flowProblems(draft);

  const setStep = (i: number, step: Step) =>
    setF((p) => ({ ...p, steps: p.steps.map((s, n) => (n === i ? step : s)) }));

  const save = async () => {
    setBusy(true);
    const { id, name, enabled, on_comment, on_dm, any_comment, keywords, public_replies, steps } = draft;
    const row = {
      name: name.trim(), enabled, on_comment, on_dm, any_comment, keywords, public_replies, steps,
      updated_at: new Date().toISOString(),
    };
    const { error } = id
      ? await igTable("ig_flows").update(row).eq("id", id)
      : await igTable("ig_flows").insert({ ...row, business_id: businessId });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Saved");
    onDone(true);
  };

  const remove = async () => {
    if (!confirm(`Delete "${flow.name}"?`)) return;
    const { error } = await igTable("ig_flows").delete().eq("id", flow.id);
    if (error) { toast.error(error.message); return; }
    onDone(true);
  };

  return (
    <div className="cv-ar__edit">
      <section className="cv-card cv-card-pad cv-ar__form">
        <label className="cv-field">
          <span className="cv-field__lab">Name</span>
          <input className="cv-input" value={f.name} placeholder="Free guide"
            onChange={(e) => setF({ ...f, name: e.target.value })} />
        </label>

        <label className="cv-field">
          <span className="cv-field__lab">Keywords, separated by commas</span>
          <input className="cv-input" value={words} placeholder="guide, free guide"
            onChange={(e) => setWords(e.target.value)} />
          <span className="cv-field__hint">Capitals and punctuation don't matter. Only whole words count.</span>
        </label>

        <div className="cv-ar__checks">
          <label><input type="checkbox" checked={f.on_comment}
            onChange={(e) => setF({ ...f, on_comment: e.target.checked })} /> In comments</label>
          <label><input type="checkbox" checked={f.on_dm}
            onChange={(e) => setF({ ...f, on_dm: e.target.checked })} /> In DMs</label>
          {f.on_comment && (
            <label><input type="checkbox" checked={f.any_comment}
              onChange={(e) => setF({ ...f, any_comment: e.target.checked })} /> Answer every comment, even without a keyword</label>
          )}
        </div>

        {f.on_comment && (
          <label className="cv-field">
            <span className="cv-field__lab">Public reply under the comment</span>
            <textarea className="cv-textarea" rows={3} value={replies}
              onChange={(e) => setReplies(e.target.value)} />
            <span className="cv-field__hint">One per line, and it rotates through them. Leave it empty to send only the DM.</span>
          </label>
        )}

        <div>
          <h3 className="cv-mt__h2">What the DM says</h3>
          {f.on_comment && f.steps.length > 1 && (
            <p className="cv-mt__hint">
              Instagram allows one DM per comment until the person writes back, so message 1 should
              give them a reason to answer. The rest sends after they do.
            </p>
          )}
          {f.steps.map((s, i) => (
            <div key={i} className="cv-ar__step">
              <div className="cv-ar__steph">
                <b>{i + 1}</b>
                <select className="cv-select" aria-label={`Message ${i + 1} type`} value={s.kind}
                  onChange={(e) => setStep(i, { kind: e.target.value as Step["kind"], text: s.text })}>
                  {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                {f.steps.length > 1 && (
                  <button type="button" className="cv-mini" aria-label={`Remove message ${i + 1}`}
                    onClick={() => setF({ ...f, steps: f.steps.filter((_, n) => n !== i) })}>
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              <textarea className="cv-textarea" rows={2} value={s.text} aria-label={`Message ${i + 1}`}
                placeholder={s.kind === "ask_email" ? "What's the best email to send it to?" : "Here's the guide you asked for:"}
                onChange={(e) => setStep(i, { ...s, text: e.target.value })} />
              {s.kind === "message" && (
                <input className="cv-input" value={s.link ?? ""} placeholder="https:// link (optional)"
                  aria-label={`Message ${i + 1} link`}
                  onChange={(e) => setStep(i, { ...s, link: e.target.value })} />
              )}
            </div>
          ))}
          <button type="button" className="cv-btn cv-btn--o cv-btn--sm"
            onClick={() => setF({ ...f, steps: [...f.steps, { kind: "message", text: "", link: "" }] })}>
            <Plus size={14} /> Add a message
          </button>
        </div>

        {problems.length > 0 && (
          <ul className="cv-ar__problems">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        )}
        <div className="cv-ar__foot">
          <button type="button" className="cv-btn cv-btn--w" disabled={busy || problems.length > 0}
            onClick={() => void save()}>Save</button>
          <button type="button" className="cv-btn cv-btn--o" onClick={() => onDone(false)}>Cancel</button>
          {flow.id && (
            <button type="button" className="cv-btn cv-btn--o" style={{ marginLeft: "auto" }}
              onClick={() => void remove()}><Trash2 size={14} /> Delete</button>
          )}
        </div>
      </section>
      <TryIt flow={draft} />
    </div>
  );
}

type Line = { who: "them" | "us" | "note"; text: string };

function TryIt({ flow }: { flow: Flow }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [at, setAt] = useState<Position | null>(null);
  const [text, setText] = useState("");
  const [via, setVia] = useState<"comment" | "dm">("comment");

  const send = () => {
    const said = text.trim();
    if (!said) return;
    setText("");
    const next: Line[] = [...lines, { who: "them", text: said }];
    const us = (m: string[]) => m.forEach((t) => next.push({ who: "us", text: t }));
    if (at) {
      const turn = answer(flow.steps, at, said);
      us(turn.messages);
      if (turn.email) next.push({ who: "note", text: `Saved ${turn.email}` });
      if (!turn.messages.length) next.push({ who: "note", text: "No more replies from here." });
      setAt(turn.position);
    } else if (pickFlow([{ ...flow, enabled: true }], via, said)) {
      if (via === "comment" && flow.public_replies[0]) {
        next.push({ who: "note", text: `Public reply: ${flow.public_replies[0]}` });
      }
      const turn = advance(flow.steps, 0, via === "comment");
      us(turn.messages);
      setAt(turn.position);
    } else next.push({ who: "note", text: "No keyword, so nothing is sent." });
    setLines(next);
  };

  return (
    <section className="cv-card cv-card-pad cv-ar__try">
      <h3 className="cv-mt__h2">Try it</h3>
      <p className="cv-mt__hint">Pretend to be a follower. Nothing is sent.</p>
      <div className="cv-seg2">
        {(["comment", "dm"] as const).map((v) => (
          <button key={v} type="button" className={via === v ? "on" : undefined}
            onClick={() => { setVia(v); setLines([]); setAt(null); }}>
            {v === "comment" ? "They comment" : "They DM"}
          </button>
        ))}
      </div>
      <div className="cv-ar__chat" aria-live="polite">
        {lines.map((l, i) => <p key={i} className={`cv-ar__l cv-ar__l--${l.who}`}>{l.text}</p>)}
      </div>
      <form className="cv-ar__say" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input className="cv-input" value={text} onChange={(e) => setText(e.target.value)}
          aria-label="What the follower writes" placeholder={at ? "Their answer" : "Type a keyword"} />
        <button type="submit" className="cv-btn cv-btn--w">Send</button>
      </form>
    </section>
  );
}
