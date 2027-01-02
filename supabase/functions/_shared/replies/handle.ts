// Comments and DMs, start to finish. Storage and the platform calls are passed
// in, so the whole path runs in a test against pretend ones. No npm: specifiers.
//
// Two ways in. Meta tells us about DMs, and about comments once it has approved
// the app (handleDelivery). Comments everywhere are also asked for on a timer,
// and replies-poll hands over what it finds (handleComment).
import {
  advance, answer, isStop, pickFlow, pickReply, PLATFORMS, type Flow, type Platform, type Position,
} from "./flow.ts";

export interface Account {
  id: string;
  business_id: string;
  platform: Platform;
  external_id: string;
  enabled: boolean;
}

export interface Person {
  id: string;
  /** The id DMs go to. */
  scoped_id: string;
  /** The id comments carry. Instagram uses one id for both, Facebook two. */
  commenter_id: string | null;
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
  detail?: string;
}

export interface Comment {
  id: string;
  text: string;
  /** Who wrote it, or null when the platform would not say. */
  from: string | null;
  username: string | null;
  /** TikTok wants the video named as well when replying. */
  post?: string;
}

export interface Store {
  account(platform: Platform, externalId: string): Promise<Account | null>;
  /** Null when this event was already taken. Meta redelivers and polling sees
   *  the same comment again, and a second claim has to lose or people get the
   *  same answer twice. */
  claim(a: Account, key: string, kind: "comment" | "dm", from: string | null, username: string | null): Promise<string | null>;
  finish(eventId: string, result: EventResult): Promise<void>;
  flows(a: Account): Promise<Flow[]>;
  person(a: Account, by: "scoped_id" | "commenter_id", id: string): Promise<Person | null>;
  createPerson(a: Account, scopedId: string, commenterId: string | null, username: string | null): Promise<Person>;
  /** False when somebody else moved this person first. */
  move(person: Person, patch: Partial<Pick<Person, "commenter_id" | "username" | "opted_out" | "flow_id" | "position">> & { email?: string }): Promise<boolean>;
  /** Whether this commenter already got this flow in the last day. */
  sentRecently(a: Account, commenterId: string, flowId: string): Promise<boolean>;
}

export interface Channel {
  /** The one DM a comment allows. Returns the id it reached. */
  privateReply(a: Account, commentId: string, text: string): Promise<string | null>;
  publicReply(a: Account, comment: Comment, text: string): Promise<void>;
  dm(a: Account, scopedId: string, text: string): Promise<void>;
}

/** Instagram's shape and Facebook's, which share nothing but the envelope. */
interface Change {
  field?: string;
  value?: {
    id?: string; text?: string;
    item?: string; verb?: string; comment_id?: string; message?: string;
    from?: { id?: string; username?: string; name?: string };
  };
}
interface Messaging {
  sender?: { id?: string };
  message?: { mid?: string; text?: string; is_echo?: boolean };
}
export interface Delivery {
  object?: string;
  entry?: Array<{ id?: string; changes?: Change[]; messaging?: Messaging[] }>;
}

/** How long a half-finished flow waits. After this, whatever they write is a
 *  new conversation and not the answer to an old question. */
const STALE_MS = 7 * 24 * 60 * 60 * 1000;
const said = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 400);

/** A new comment, or null for anything else Meta reports: edits, likes, posts. */
function commentIn(c: Change): Comment | null {
  const v = c.value;
  if (c.field === "comments" && v?.id) {
    return { id: v.id, text: v.text ?? "", from: v.from?.id ?? null, username: v.from?.username ?? null };
  }
  if (c.field === "feed" && v?.item === "comment" && v.verb === "add" && v.comment_id) {
    return { id: v.comment_id, text: v.message ?? "", from: v.from?.id ?? null, username: v.from?.name ?? null };
  }
  return null;
}

export async function handleDelivery(
  body: Delivery, store: Store, channel: Channel, now: () => Date = () => new Date(),
): Promise<void> {
  const platform = body.object === "instagram" ? "instagram" : body.object === "page" ? "facebook" : null;
  if (!platform) return;
  for (const entry of body.entry ?? []) {
    if (!entry.id) continue;
    const account = await store.account(platform, entry.id);
    if (!account) continue;
    for (const c of entry.changes ?? []) {
      const comment = commentIn(c);
      if (comment) await handleComment(account, comment, store, channel);
    }
    for (const m of entry.messaging ?? []) await onDm(account, m, store, channel, now());
  }
}

type Answer = (a: Account, c: Comment, flow: Flow, store: Store, channel: Channel) => Promise<string | undefined>;

/** Null when there was nothing to do: our own comment, or one already handled. */
export async function handleComment(
  a: Account, c: Comment, store: Store, channel: Channel,
): Promise<Outcome | null> {
  // Our own public replies come back as comments. Answering them is a loop.
  if (c.from === a.external_id) return null;
  const event = await store.claim(a, `${a.platform}:comment:${c.id}`, "comment", c.from, c.username);
  if (!event) return null;

  // The text is kept only once a flow answers. What people write otherwise is
  // none of this table's business.
  let result: EventResult = { outcome: "no_match" };
  try {
    const flow = a.enabled ? pickFlow(await store.flows(a), a.platform, "comment", c.text) : null;
    if (!a.enabled) result.outcome = "off";
    else if (flow) {
      result = { ...result, text: c.text, flow_id: flow.id };
      // Without a name it could be our own reply, so it is left alone.
      if (!c.from) throw new Error("The platform didn't say who wrote this comment, so it wasn't answered.");
      if ((await store.person(a, "commenter_id", c.from))?.opted_out) result.outcome = "opted_out";
      else if (await store.sentRecently(a, c.from, flow.id)) result.outcome = "already_sent";
      else {
        const send = PLATFORMS[a.platform].dm ? dmAnswer : publicAnswer;
        const detail = await send(a, c, flow, store, channel);
        result = { ...result, outcome: "sent", ...(detail ? { detail } : {}) };
      }
    }
  } catch (e) {
    result = { ...result, outcome: "failed", detail: said(e) };
  }
  await store.finish(event, result);
  return result.outcome;
}

const publicAnswer: Answer = async (a, c, flow, _store, channel) => {
  await channel.publicReply(a, c, pickReply(flow.comment_replies, c.id)!);
  return undefined;
};

/** Throws only if the DM did not go out. Trouble after that is a note, because
 *  "failed" would be untrue. */
const dmAnswer: Answer = async (a, c, flow, store, channel) => {
  const turn = advance(flow.steps, 0, true);
  const reached = (await channel.privateReply(a, c.id, turn.messages[0])) ?? c.from!;
  try {
    const person = await store.person(a, "scoped_id", reached) ??
      await store.createPerson(a, reached, c.from, c.username);
    await store.move(person, {
      username: c.username ?? person.username,
      commenter_id: c.from,
      flow_id: turn.position ? flow.id : null,
      position: turn.position,
    });
    // After the DM, never before: this is the line that says "sent you a
    // message", and it should not be posted when that is not true.
    const line = pickReply(flow.public_replies, c.id);
    if (line) await channel.publicReply(a, c, line);
  } catch (e) {
    return `The DM was sent, but something after it failed: ${said(e)}`;
  }
  return undefined;
};

/** On Instagram the DM id is the commenter id too, so a STOP sent by DM has to
 *  count for their next comment. Facebook's ids differ and are only linked
 *  once a comment has been answered. */
const samePersonId = (a: Account, id: string) => (a.platform === "instagram" ? id : null);

async function onDm(a: Account, m: Messaging, store: Store, channel: Channel, now: Date) {
  const from = m.sender?.id;
  const mid = m.message?.mid;
  const text = m.message?.text ?? "";
  // is_echo is our own outgoing message reported back.
  if (!from || !mid || m.message?.is_echo || from === a.external_id || !text) return;
  const event = await store.claim(a, `${a.platform}:dm:${mid}`, "dm", null, null);
  if (!event) return;

  let result: EventResult = { outcome: "no_match" };
  try {
    if (!a.enabled) {
      await store.finish(event, { ...result, outcome: "off" });
      return;
    }
    const flows = await store.flows(a);
    const person = await store.person(a, "scoped_id", from);
    const at = person?.position && now.getTime() - new Date(person.updated_at).getTime() < STALE_MS
      ? person.position : null;

    if (isStop(text)) {
      const p = person ?? await store.createPerson(a, from, samePersonId(a, from), null);
      await store.move(p, { opted_out: true, flow_id: null, position: null });
      await store.finish(event, { ...result, outcome: "stopped" });
      return;
    }

    const matched = pickFlow(flows, a.platform, "dm", text);
    const current = at && person ? flows.find((f) => f.id === person.flow_id && f.enabled && f.platforms.includes(a.platform)) : null;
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
      const p = person ?? await store.createPerson(a, from, samePersonId(a, from), null);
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
        for (const line of turn.messages) { await channel.dm(a, from, line); sent++; }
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
