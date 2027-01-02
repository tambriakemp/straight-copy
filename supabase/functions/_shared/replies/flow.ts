// What an auto-reply says and when — pure, no npm: specifiers, because the
// admin page imports this for its "Try it" box and the webhook runs it for
// real. One copy is the point: a preview that disagrees with what gets sent
// is worse than no preview.

export type Platform = "instagram" | "facebook" | "threads" | "youtube" | "tiktok";

/** What each place allows. Only Instagram and Facebook let anybody send a DM
 *  to somebody who commented; the other three have no such call at all, so
 *  there the answer is a public reply that carries the link itself. */
export const PLATFORMS: Record<Platform, { label: string; dm: boolean; max: number }> = {
  instagram: { label: "Instagram", dm: true, max: 1000 },
  facebook: { label: "Facebook", dm: true, max: 2000 },
  threads: { label: "Threads", dm: false, max: 500 },
  youtube: { label: "YouTube", dm: false, max: 10_000 },
  tiktok: { label: "TikTok", dm: false, max: 1200 },
};
export const PLATFORM_KEYS = Object.keys(PLATFORMS) as Platform[];

export type Step =
  | { kind: "message"; text: string; link?: string }
  /** Waits for any answer before going on. */
  | { kind: "ask"; text: string }
  /** Waits for an email address and saves it. */
  | { kind: "ask_email"; text: string };

export interface Flow {
  id: string;
  name: string;
  enabled: boolean;
  platforms: Platform[];
  on_comment: boolean;
  on_dm: boolean;
  keywords: string[];
  /** Answer every comment, keyword or not. Never applies to DMs. */
  any_comment: boolean;
  /** "Check your DMs" — said in public once the DM has gone out. */
  public_replies: string[];
  /** The whole answer, where there are no DMs. */
  comment_replies: string[];
  steps: Step[];
}

/** Where somebody is in a flow. `next` is the step their answer leads to. */
export interface Position {
  next: number;
  waiting: "reply" | "email";
  tries: number;
}

export interface Turn {
  messages: string[];
  /** Null when the flow is over. */
  position: Position | null;
  email?: string;
}

export const EMAIL_RETRY =
  "That doesn't look like an email address. Can you send it one more time?";

/** Counted in bytes, so an emoji is four. Instagram really counts that way;
 *  for the others it only errs short. */
const bytes = (s: string) => new TextEncoder().encode(s).length;

/** Lower case, punctuation and emoji to spaces, so "GUIDE!!" is "guide". */
export function normalise(text: string): string {
  return text.toLowerCase().normalize("NFKC")
    .replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Whole words only: "guide" must not fire on "guidelines". */
export function hasKeyword(text: string, keyword: string): boolean {
  const k = normalise(keyword);
  return k !== "" && ` ${normalise(text)} `.includes(` ${k} `);
}

/** The longest matching keyword wins, so "free guide" beats "guide". An
 *  any-comment flow is only ever the fallback. */
export function pickFlow(flows: Flow[], platform: Platform, via: "comment" | "dm", text: string): Flow | null {
  const { dm } = PLATFORMS[platform];
  const live = flows.filter((f) => f.enabled && f.platforms.includes(platform) &&
    (dm ? f.steps.length > 0 && (via === "comment" ? f.on_comment : f.on_dm)
      : via === "comment" && f.comment_replies.some((r) => r.trim())));
  let best: Flow | null = null;
  let length = 0;
  for (const f of live) {
    for (const k of f.keywords) {
      const n = normalise(k).length;
      if (n > length && hasKeyword(text, k)) { best = f; length = n; }
    }
  }
  return best ?? (via === "comment" ? live.find((f) => f.any_comment) ?? null : null);
}

export function stepText(step: Step): string {
  const link = step.kind === "message" ? step.link?.trim() : "";
  return link ? `${step.text.trim()}\n\n${link}`.trim() : step.text.trim();
}

/**
 * Send from step `from` until something needs an answer.
 *
 * `onlyOne` is the comment case. Meta allows ONE message to somebody who
 * commented, and nothing more until they write back — so a flow with more
 * steps parks itself and carries on when they answer.
 */
export function advance(steps: Step[], from: number, onlyOne = false): Turn {
  const messages: string[] = [];
  for (let i = from; i < steps.length; i++) {
    const step = steps[i];
    messages.push(stepText(step));
    if (step.kind === "ask_email") {
      return { messages, position: { next: i + 1, waiting: "email", tries: 0 } };
    }
    const more = i + 1 < steps.length;
    if ((step.kind === "ask" || onlyOne) && more) {
      return { messages, position: { next: i + 1, waiting: "reply", tries: 0 } };
    }
  }
  return { messages, position: null };
}

export function findEmail(text: string): string | null {
  const m = text.match(/[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i);
  return m ? m[0].toLowerCase() : null;
}

/** Their answer. A second miss on the email ends the flow without a word:
 *  by then it is a person talking, and a bot repeating itself is the worst
 *  thing to put in front of them. */
export function answer(steps: Step[], at: Position, text: string): Turn {
  if (at.waiting === "reply") return advance(steps, at.next);
  const email = findEmail(text);
  if (email) return { ...advance(steps, at.next), email };
  if (at.tries > 0) return { messages: [], position: null };
  return { messages: [EMAIL_RETRY], position: { ...at, tries: at.tries + 1 } };
}

export function isStop(text: string): boolean {
  return ["stop", "unsubscribe"].includes(normalise(text));
}

/** Same comment, same wording, however often Meta redelivers it. */
export function pickReply(replies: string[], seed: string): string | null {
  const usable = replies.map((r) => r.trim()).filter(Boolean);
  if (!usable.length) return null;
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return usable[h % usable.length];
}

/** Everything wrong with a flow, in words for the person editing it. */
export function flowProblems(f: Omit<Flow, "id" | "enabled">): string[] {
  const out: string[] = [];
  const byDm = f.platforms.filter((p) => PLATFORMS[p].dm);
  const inPublic = f.platforms.filter((p) => !PLATFORMS[p].dm);
  const comments = inPublic.length > 0 || f.on_comment;
  const tooLong = (text: string, where: Platform[]) =>
    where.filter((p) => bytes(text) > PLATFORMS[p].max).map((p) => PLATFORMS[p].label).join(" and ");

  if (!f.name.trim()) out.push("Give it a name.");
  if (!f.platforms.length) out.push("Choose at least one place it runs.");
  const words = f.keywords.some((k) => normalise(k));
  if (!words && !(f.any_comment && comments)) out.push("Add at least one keyword.");

  if (byDm.length) {
    if (!f.on_comment && !f.on_dm) out.push("Choose comments, DMs or both.");
    if (!words && f.on_dm) out.push("DMs need a keyword.");
    if (!f.steps.length) out.push("Add at least one message.");
    f.steps.forEach((s, i) => {
      const n = `Message ${i + 1}`;
      if (!s.text.trim()) out.push(`${n} is empty.`);
      const where = tooLong(stepText(s), byDm);
      if (where) out.push(`${n} is too long for ${where}.`);
      if (s.kind === "message" && s.link?.trim() && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(s.link.trim())) {
        out.push(`${n} needs a full link that starts with https://`);
      }
    });
  }
  if (inPublic.length) {
    const lines = f.comment_replies.filter((r) => r.trim());
    if (!lines.length) out.push(`Write the public answer for ${inPublic.map((p) => PLATFORMS[p].label).join(", ")}.`);
    lines.forEach((line, i) => {
      const where = tooLong(line, inPublic);
      if (where) out.push(`Public answer ${i + 1} is too long for ${where}.`);
    });
  }
  return out;
}
