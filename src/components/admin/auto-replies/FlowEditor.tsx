// One flow: what starts it, what gets said, and a box to try it in.
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { replyTable } from "@/lib/autoReplies";
import {
  advance, answer, flowProblems, pickFlow, PLATFORM_KEYS, PLATFORMS,
  type Flow, type Platform, type Position, type Step,
} from "../../../../supabase/functions/_shared/replies/flow";

const KIND_LABEL: Record<Step["kind"], string> = {
  message: "Send a message",
  ask: "Ask, then wait for an answer",
  ask_email: "Ask for their email",
};

const splitLines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
const names = (ps: Platform[]) => ps.map((p) => PLATFORMS[p].label).join(", ").replace(/, ([^,]*)$/, " and $1");
const splitWords = (s: string) => s.split(",").map((w) => w.trim()).filter(Boolean);

export default function FlowEditor({ businessId, flow, onDone }: {
  businessId: string; flow: Flow; onDone: (saved: boolean) => void;
}) {
  const [f, setF] = useState<Flow>(flow);
  const [words, setWords] = useState(flow.keywords.join(", "));
  const [replies, setReplies] = useState(flow.public_replies.join("\n"));
  const [answers, setAnswers] = useState(flow.comment_replies.join("\n"));
  const [busy, setBusy] = useState(false);

  const draft: Flow = useMemo(() => ({
    ...f,
    keywords: splitWords(words),
    public_replies: splitLines(replies),
    comment_replies: splitLines(answers),
  }), [f, words, replies, answers]);
  const problems = flowProblems(draft);
  const byDm = f.platforms.filter((p) => PLATFORMS[p].dm);
  const inPublic = f.platforms.filter((p) => !PLATFORMS[p].dm);

  const setStep = (i: number, step: Step) =>
    setF((p) => ({ ...p, steps: p.steps.map((s, n) => (n === i ? step : s)) }));

  const save = async () => {
    setBusy(true);
    const { id, ...rest } = draft;
    const row = {
      name: rest.name.trim(), enabled: rest.enabled, platforms: rest.platforms,
      on_comment: rest.on_comment, on_dm: rest.on_dm, any_comment: rest.any_comment,
      keywords: rest.keywords, public_replies: rest.public_replies,
      comment_replies: rest.comment_replies, steps: rest.steps,
      updated_at: new Date().toISOString(),
    };
    const { error } = id
      ? await replyTable("ar_flows").update(row).eq("id", id)
      : await replyTable("ar_flows").insert({ ...row, business_id: businessId });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Saved");
    onDone(true);
  };

  const remove = async () => {
    if (!confirm(`Delete "${flow.name}"?`)) return;
    const { error } = await replyTable("ar_flows").delete().eq("id", flow.id);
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

        <div className="cv-field">
          <span className="cv-field__lab">Where it runs</span>
          <div className="cv-ar__checks">
            {PLATFORM_KEYS.map((p) => (
              <label key={p}><input type="checkbox" checked={f.platforms.includes(p)}
                onChange={(e) => setF({
                  ...f, platforms: PLATFORM_KEYS.filter((k) => (k === p ? e.target.checked : f.platforms.includes(k))),
                })} /> {PLATFORMS[p].label}</label>
            ))}
          </div>
        </div>

        {(inPublic.length > 0 || f.on_comment) && (
          <div className="cv-ar__checks">
            <label><input type="checkbox" checked={f.any_comment}
              onChange={(e) => setF({ ...f, any_comment: e.target.checked })} /> Answer every comment, even without a keyword</label>
          </div>
        )}

        {inPublic.length > 0 && (
          <label className="cv-field">
            <span className="cv-field__lab">Public answer on {names(inPublic)}</span>
            <textarea className="cv-textarea" rows={3} value={answers}
              placeholder="Here you go: https://…" onChange={(e) => setAnswers(e.target.value)} />
            <span className="cv-field__hint">
              There are no automatic DMs here, so put the link in the answer. One per line, and it
              rotates through them. Write a few, because the same words over and over can look like spam.
              {inPublic.includes("youtube") && " Links under YouTube Shorts can't be tapped, so there say where to find it, such as your profile."}
            </span>
          </label>
        )}

        {byDm.length > 0 && (<>
        <div className="cv-field">
          <span className="cv-field__lab">On {names(byDm)}, answer</span>
          <div className="cv-ar__checks">
            <label><input type="checkbox" checked={f.on_comment}
              onChange={(e) => setF({ ...f, on_comment: e.target.checked })} /> Comments</label>
            <label><input type="checkbox" checked={f.on_dm}
              onChange={(e) => setF({ ...f, on_dm: e.target.checked })} /> DMs</label>
          </div>
        </div>

        {f.on_comment && (
          <label className="cv-field">
            <span className="cv-field__lab">Public reply once the DM is sent</span>
            <textarea className="cv-textarea" rows={3} value={replies}
              onChange={(e) => setReplies(e.target.value)} />
            <span className="cv-field__hint">One per line, and it rotates through them. Leave it empty to send only the DM.</span>
          </label>
        )}

        <div>
          <h3 className="cv-mt__h2">What the DM says</h3>
          {f.on_comment && f.steps.length > 1 && (
            <p className="cv-mt__hint">
              {names(byDm)} {byDm.length > 1 ? "allow" : "allows"} one DM per comment until the person writes
              back, so message 1 should give them a reason to answer. The rest sends after they do.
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
        </>)}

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
  const [wanted, setWanted] = useState<Platform>("instagram");
  const [how, setHow] = useState<"comment" | "dm">("comment");
  const where = flow.platforms.includes(wanted) ? wanted : flow.platforms[0] ?? wanted;
  const { dm } = PLATFORMS[where];
  const via = dm ? how : "comment";
  const restart = () => { setLines([]); setAt(null); };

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
    } else if (!dm && pickFlow([{ ...flow, enabled: true }], where, "comment", said)) {
      next.push({ who: "note", text: "Public answer" });
      us(flow.comment_replies.slice(0, 1));
    } else if (pickFlow([{ ...flow, enabled: true }], where, via, said)) {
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
      <div className="cv-ar__say">
        <select className="cv-select" aria-label="Where" value={where}
          onChange={(e) => { setWanted(e.target.value as Platform); restart(); }}>
          {(flow.platforms.length ? flow.platforms : [where]).map((p) => (
            <option key={p} value={p}>{PLATFORMS[p].label}</option>
          ))}
        </select>
        {dm && (
          <div className="cv-seg2">
            {(["comment", "dm"] as const).map((v) => (
              <button key={v} type="button" className={via === v ? "on" : undefined}
                onClick={() => { setHow(v); restart(); }}>
                {v === "comment" ? "Comment" : "DM"}
              </button>
            ))}
          </div>
        )}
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
