// One webhook delivery from Instagram, start to finish. Storage and the
// Instagram calls are passed in, so the whole path runs in a test against
// pretend comments and DMs. No npm: specifiers.
import {
  advance, answer, isStop, pickFlow, pickReply, type Flow, type Position,
} from "./flow.ts";

export interface Business { id: string; ig_user_id: string; enabled: boolean }

export interface Person {
  id: string;
  username: string | null;
  opted_out: boolean;
  flow_id: string | null;
  position: Position | null;
  updated_at: string;
  version: number;
}

export type Outcome =
  | "sent" | "no_match" | "off" | "already_sent" | "opted_out" | "stopped" | "failed" | "ended";

export interface EventResult {
  outcome: Outcome;
  text?: string;
  flow_id?: string;
  scoped_id?: string;
  detail?: string;
}

export interface Store {
  business(igUserId: string): Promise<Business | null>;
  /** Null when this event was already taken. Meta redelivers, and a second
   *  claim has to lose or people get the same DM twice. */
  claim(businessId: string, key: string, kind: "comment" | "dm", username: string | null): Promise<string | null>;
  finish(eventId: string, result: EventResult): Promise<void>;
  flows(businessId: string): Promise<Flow[]>;
  person(businessId: string, scopedId: string): Promise<Person | null>;
  createPerson(businessId: string, scopedId: string, username: string | null): Promise<Person>;
  /** False when somebody else moved this person first. */
  move(person: Person, patch: Partial<Omit<Person, "id" | "version" | "updated_at">> & { email?: string }): Promise<boolean>;
  sentRecently(businessId: string, scopedId: string, flowId: string): Promise<boolean>;
}

export interface Instagram {
  /** The one DM a comment allows. Returns who it reached. */
  privateReply(business: Business, commentId: string, text: string): Promise<string | null>;
  publicReply(business: Business, commentId: string, text: string): Promise<void>;
  dm(business: Business, scopedId: string, text: string): Promise<void>;
}

interface CommentValue {
  id?: string; text?: string; from?: { id?: string; username?: string };
}
interface Messaging {
  sender?: { id?: string };
  message?: { mid?: string; text?: string; is_echo?: boolean };
}
export interface Delivery {
  object?: string;
  entry?: Array<{
    id?: string;
    changes?: Array<{ field?: string; value?: CommentValue }>;
    messaging?: Messaging[];
  }>;
}

/** How long a half-finished flow waits. After this, whatever they write is a
 *  new conversation and not the answer to an old question. */
const STALE_MS = 7 * 24 * 60 * 60 * 1000;
const said = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 400);

export async function handleDelivery(
  body: Delivery, store: Store, ig: Instagram, now: () => Date = () => new Date(),
): Promise<void> {
  if (body.object !== "instagram") return;
  for (const entry of body.entry ?? []) {
    if (!entry.id) continue;
    const business = await store.business(entry.id);
    if (!business) continue;
    for (const c of entry.changes ?? []) {
      if (c.field === "comments" && c.value) await onComment(business, c.value, store, ig);
    }
    for (const m of entry.messaging ?? []) await onDm(business, m, store, ig, now());
  }
}

async function onComment(b: Business, c: CommentValue, store: Store, ig: Instagram) {
  const from = c.from?.id;
  // Our own public replies come back as comments. Answering them is a loop.
  if (!c.id || !from || from === b.ig_user_id) return;
  const event = await store.claim(b.id, `comment:${c.id}`, "comment", c.from?.username ?? null);
  if (!event) return;

  const text = c.text ?? "";
  // Kept only once a flow answers. What people write otherwise is none of
  // this table's business.
  let result: EventResult = { outcome: "no_match", scoped_id: from };
  try {
    const flow = b.enabled ? pickFlow(await store.flows(b.id), "comment", text) : null;
    if (!b.enabled) result = { ...result, outcome: "off" };
    else if (flow) {
      result = { ...result, text, flow_id: flow.id };
      const known = await store.person(b.id, from);
      if (known?.opted_out) result.outcome = "opted_out";
      else if (await store.sentRecently(b.id, from, flow.id)) result.outcome = "already_sent";
      else {
        const turn = advance(flow.steps, 0, true);
        const reached = (await ig.privateReply(b, c.id, turn.messages[0])) ?? from;
        result = { ...result, outcome: "sent", scoped_id: reached };
        const person = await store.person(b.id, reached) ??
          await store.createPerson(b.id, reached, c.from?.username ?? null);
        await store.move(person, {
          username: c.from?.username ?? person.username,
          flow_id: turn.position ? flow.id : null,
          position: turn.position,
        });
        // After the DM, never before: this is the line that says "sent you a
        // message", and it should not be posted when that is not true.
        const line = pickReply(flow.public_replies, c.id);
        if (line) {
          try { await ig.publicReply(b, c.id, line); }
          catch (e) { result.detail = `DM sent, but the public reply failed: ${said(e)}`; }
        }
      }
    }
  } catch (e) {
    // "sent" stands if the DM went out and only the bookkeeping failed.
    result = result.outcome === "sent"
      ? { ...result, detail: said(e) }
      : { ...result, outcome: "failed", detail: said(e) };
  }
  await store.finish(event, result);
}

async function onDm(b: Business, m: Messaging, store: Store, ig: Instagram, now: Date) {
  const from = m.sender?.id;
  const mid = m.message?.mid;
  const text = m.message?.text ?? "";
  // is_echo is our own outgoing message reported back.
  if (!from || !mid || m.message?.is_echo || from === b.ig_user_id || !text) return;
  const event = await store.claim(b.id, `dm:${mid}`, "dm", null);
  if (!event) return;

  let result: EventResult = { outcome: "no_match", scoped_id: from };
  try {
    if (!b.enabled) {
      await store.finish(event, { ...result, outcome: "off" });
      return;
    }
    const flows = await store.flows(b.id);
    const person = await store.person(b.id, from);
    const at = person?.position && now.getTime() - new Date(person.updated_at).getTime() < STALE_MS
      ? person.position : null;

    if (isStop(text)) {
      const p = person ?? await store.createPerson(b.id, from, null);
      await store.move(p, { opted_out: true, flow_id: null, position: null });
      await store.finish(event, { ...result, outcome: "stopped" });
      return;
    }

    const matched = pickFlow(flows, "dm", text);
    const current = at && person ? flows.find((f) => f.id === person.flow_id && f.enabled) : null;
    let turn = at && current ? answer(current.steps, at, text) : null;
    let flow = current ?? null;
    // Asked for an email and they typed a keyword instead: they want the
    // other thing, so give them that rather than "not an email address".
    if (!turn || (matched && at?.waiting === "email" && !turn.email)) {
      turn = matched ? advance(matched.steps, 0) : null;
      flow = matched;
    }

    if (turn && flow) {
      result = { ...result, text, flow_id: flow.id, outcome: turn.messages.length ? "sent" : "ended" };
      const p = person ?? await store.createPerson(b.id, from, null);
      const before = { flow_id: p.flow_id, position: p.position };
      // Move first, then send. Two messages arriving together would otherwise
      // both read the same step and both send it.
      const moved = await store.move(p, {
        opted_out: false,
        flow_id: turn.position ? flow.id : null, position: turn.position,
        ...(turn.email ? { email: turn.email } : {}),
      });
      if (!moved) {
        await store.finish(event, { ...result, outcome: "already_sent" });
        return;
      }
      let sent = 0;
      try {
        for (const line of turn.messages) { await ig.dm(b, from, line); sent++; }
      } catch (e) {
        // Nothing went out: put them back so their next message tries again.
        if (sent === 0) await store.move({ ...p, version: p.version + 1 }, before);
        throw e;
      }
    } else if (person?.position) {
      await store.move(person, { flow_id: null, position: null });
    }
  } catch (e) {
    result = { ...result, outcome: "failed", detail: said(e) };
  }
  await store.finish(event, result);
}
