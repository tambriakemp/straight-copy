// Pretend comments and DMs, run through the code the webhook runs. Only the
// database and Instagram itself are stood in for.
import { describe, it, expect, beforeEach } from "vitest";
import { createHmac } from "node:crypto";
import {
  flowProblems, hasKeyword, pickFlow, EMAIL_RETRY, type Flow,
} from "../../supabase/functions/_shared/replies/flow";
import {
  handleDelivery, type Account, type Channel, type Comment, type EventResult, type Person, type Store,
} from "../../supabase/functions/_shared/replies/handle";
import { answerAll, pollSince } from "../../supabase/functions/_shared/replies/poll";
import { signatureOk } from "../../supabase/functions/_shared/replies/signature";

const flow = (over: Partial<Flow> = {}): Flow => ({
  id: "f1", name: "Guide", enabled: true, platforms: ["instagram", "facebook", "youtube"], on_comment: true, on_dm: true, any_comment: false,
  keywords: ["guide"], public_replies: ["Sent!"], comment_replies: ["Here: https://example.com/g"],
  steps: [{ kind: "message", text: "Here it is", link: "https://example.com/g" }], ...over,
});
const emailFlow = flow({
  steps: [
    { kind: "ask_email", text: "What's your email?" },
    { kind: "message", text: "Thanks!", link: "https://example.com/g" },
  ],
});

const account = (business_id: string, platform: Account["platform"], external_id: string): Account =>
  ({ id: `${business_id}-${platform}`, business_id, platform, external_id, enabled: true });
const accounts = [
  account("bree", "instagram", "IG_BREE"), account("yolk", "instagram", "IG_YOLK"),
  account("bree", "facebook", "PAGE_BREE"), account("bree", "youtube", "YT_BREE"),
];
const youtube = accounts[3];
let flows: Record<string, Flow[]>;
let people: Map<string, Person & { email?: string }>;
let events: Map<string, { acct: string; key: string; from: string | null; result?: EventResult }>;
let sent: string[];
let fails: boolean;
let n: number;

const store: Store = {
  account: async (p, id) => accounts.find((a) => a.platform === p && a.external_id === id) ?? null,
  claim: async (a, key, _kind, from) => {
    if ([...events.values()].some((e) => e.key === key)) return null;
    const id = `e${++n}`;
    events.set(id, { acct: a.id, key, from });
    return id;
  },
  finish: async (id, result) => { events.get(id)!.result = result; },
  flows: async (a) => flows[a.business_id] ?? [],
  person: async (a, by, id) => {
    const p = [...people.values()].find((x) => x.id.startsWith(`${a.id}:`) && x[by] === id);
    return p ? { ...p } : null;
  },
  createPerson: async (a, scoped_id, commenter_id, username) => {
    const p: Person = {
      id: `${a.id}:${scoped_id}`, scoped_id, commenter_id, username, opted_out: false, flow_id: null,
      position: null, updated_at: new Date().toISOString(), version: 0,
    };
    people.set(p.id, p);
    return { ...p };
  },
  move: async (person, patch) => {
    const live = people.get(person.id)!;
    if (live.version !== person.version) return false;
    people.set(person.id, { ...live, ...patch, version: live.version + 1 });
    return true;
  },
  sentRecently: async (a, from, f) => [...events.values()].some((e) => e.acct === a.id && e.from === from &&
    e.result?.outcome === "sent" && e.result.flow_id === f),
};
const guard = () => { if (fails) throw new Error("outside window"); };
const channel: Channel = {
  // Facebook reaches people under a different id from the one on the comment.
  privateReply: async (a, c, t) => { guard(); sent.push(`${a.business_id} private ${c}: ${t}`); return a.platform === "facebook" ? "psid" : "ann"; },
  publicReply: async (a, c, t) => { guard(); sent.push(`${a.business_id} public ${c.id}: ${t}`); },
  dm: async (a, to, t) => { guard(); sent.push(`${a.business_id} dm ${to}: ${t}`); },
};

const comment = (text: string, id = "c1", from = "ann", acct = "IG_BREE") => handleDelivery({
  object: "instagram",
  entry: [{ id: acct, changes: [{ field: "comments", value: { id, text, from: { id: from, username: from } } }] }],
}, store, channel);
const dm = (text: string, mid = `m${++n}`, acct = "IG_BREE", echo = false) => handleDelivery({
  object: "instagram",
  entry: [{ id: acct, messaging: [{ sender: { id: "ann" }, message: { mid, text, is_echo: echo } }] }],
}, store, channel);
const pageComment = (message: string, comment_id = "p1", over: Record<string, unknown> = {}) => handleDelivery({
  object: "page",
  entry: [{ id: "PAGE_BREE", changes: [{ field: "feed", value: {
    item: "comment", verb: "add", comment_id, message, from: { id: "asid", name: "Ann" }, ...over,
  } }] }],
}, store, channel);
const pageDm = (text: string) => handleDelivery({
  object: "page", entry: [{ id: "PAGE_BREE", messaging: [{ sender: { id: "psid" }, message: { mid: `m${++n}`, text } }] }],
}, store, channel);
const yt = (id: string, text = "guide", from: string | null = id): Comment => ({ id, text, from, username: from });
const outcomes = () => [...events.values()].map((e) => e.result?.outcome);

beforeEach(() => {
  flows = { bree: [flow()], yolk: [flow({ id: "y1", keywords: ["eggs"] })] };
  people = new Map(); events = new Map(); sent = []; fails = false; n = 0;
  accounts.forEach((a) => { a.enabled = true; });
});

describe("a comment", () => {
  it("gets the DM with the link, then the public reply", async () => {
    await comment("GUIDE please!! 🙏");
    expect(sent).toEqual(["bree private c1: Here it is\n\nhttps://example.com/g", "bree public c1: Sent!"]);
  });
  it("is answered once when Meta delivers it twice", async () => {
    await comment("guide"); await comment("guide");
    expect(sent).toHaveLength(2);
  });
  it("does not send the same thing again to somebody who comments twice", async () => {
    await comment("guide"); await comment("guide", "c2");
    expect(sent).toHaveLength(2);
    expect(outcomes()).toEqual(["sent", "already_sent"]);
  });
  it("ignores the account's own replies", async () => {
    await comment("guide", "c1", "IG_BREE");
    expect(sent).toEqual([]);
    expect(events.size).toBe(0);
  });
  it("does not claim a DM went out when it didn't", async () => {
    fails = true;
    await comment("guide");
    expect(sent).toEqual([]);
    expect([...events.values()][0].result).toMatchObject({ outcome: "failed", detail: "outside window" });
  });
  it("sends only the first message until they answer", async () => {
    flows.bree = [flow({ steps: [{ kind: "message", text: "Want it?" }, { kind: "message", text: "Here" }] })];
    await comment("guide");
    expect(sent.filter((s) => s.includes("private"))).toEqual(["bree private c1: Want it?"]);
    await dm("yes");
    expect(sent.at(-1)).toBe("bree dm ann: Here");
  });
});

describe("Facebook", () => {
  it("sends the DM, and carries on when they answer under their other id", async () => {
    flows.bree = [emailFlow];
    await pageComment("guide"); await pageDm("ann@example.com");
    expect(sent).toEqual(["bree private p1: What's your email?", "bree public p1: Sent!",
      "bree dm psid: Thanks!\n\nhttps://example.com/g"]);
  });
  it("respects a STOP sent by DM when they comment again", async () => {
    await pageComment("guide"); await pageDm("stop");
    flows.bree.push(flow({ id: "f2", keywords: ["price"] }));
    await pageComment("price", "p2");
    expect(outcomes()).toEqual(["sent", "stopped", "opted_out"]);
  });
  it("answers a comment once when it is both read and notified", async () => {
    await answerAll(accounts[2], [{ id: "p1", text: "guide", from: "asid", username: "Ann" }], store, channel);
    await pageComment("guide");
    expect(sent).toEqual(["bree private p1: Here it is\n\nhttps://example.com/g", "bree public p1: Sent!"]);
  });
  it("leaves likes, edits and the Page's own comments alone", async () => {
    await pageComment("guide", "p1", { item: "like" });
    await pageComment("guide", "p1", { verb: "edited" });
    await pageComment("guide", "p1", { from: { id: "PAGE_BREE" } });
    expect(events.size).toBe(0);
  });
  it("says so when Facebook hides who commented", async () => {
    await pageComment("guide", "p1", { from: undefined });
    expect(sent).toEqual([]);
    expect(outcomes()).toEqual(["failed"]);
  });
});

describe("a platform with no DMs", () => {
  it("answers in public, oldest first, once each", async () => {
    await answerAll(youtube, [yt("new"), yt("old"), yt("me", "guide", "YT_BREE"), yt("x", "nice")], store, channel);
    await answerAll(youtube, [yt("new")], store, channel);
    expect(sent).toEqual(["bree public old: Here: https://example.com/g", "bree public new: Here: https://example.com/g"]);
  });
  it("stops at a failure and leaves the rest for next time", async () => {
    fails = true;
    expect(await answerAll(youtube, [yt("b"), yt("a")], store, channel)).toMatch(/didn't go through/);
    fails = false;
    expect(await answerAll(youtube, [yt("b"), yt("a")], store, channel)).toBeNull();
    expect(sent).toEqual(["bree public b: Here: https://example.com/g"]);
  });
  it("needs a public answer to run there", async () => {
    flows.bree = [flow({ comment_replies: [] })];
    await answerAll(youtube, [yt("a")], store, channel);
    expect(sent).toEqual([]);
  });
  it("never reaches back before it was switched on", () => {
    const now = new Date("2027-01-02T12:00:00Z");
    const at = (from: string | null, last: string | null) => pollSince(from, last, now).toISOString();
    expect(at("2027-01-02T11:00:00Z", null)).toBe("2027-01-02T11:00:00.000Z");
    expect(at("2027-01-02T11:00:00Z", "2027-01-02T11:05:00Z")).toBe("2027-01-02T11:00:00.000Z");
    expect(at("2027-01-01T00:00:00Z", "2027-01-02T11:55:00Z")).toBe("2027-01-02T11:40:00.000Z");
    expect(at(null, null)).toBe(now.toISOString());
  });
});

describe("the businesses", () => {
  it("never answer with each other's keywords", async () => {
    await comment("guide", "c1", "ann", "IG_YOLK"); await comment("eggs", "c2");
    expect(sent).toEqual([]);
    await comment("eggs", "c3", "ann", "IG_YOLK");
    expect(sent.every((s) => s.startsWith("yolk"))).toBe(true);
  });
  it("send nothing while switched off, and keep no text", async () => {
    accounts[0].enabled = false;
    await comment("guide"); await dm("guide");
    expect(sent).toEqual([]);
    expect(outcomes()).toEqual(["off", "off"]);
    expect([...events.values()].every((e) => e.result?.text === undefined)).toBe(true);
  });
});

describe("asking for an email", () => {
  beforeEach(() => { flows.bree = [emailFlow]; });
  it("saves it and sends the link", async () => {
    await comment("guide"); await dm("sure, it's Ann@Example.com.");
    expect(people.get("bree-instagram:ann")?.email).toBe("ann@example.com");
    expect(sent.at(-1)).toContain("https://example.com/g");
    expect(people.get("bree-instagram:ann")?.position).toBeNull();
  });
  it("asks once more, then leaves them alone", async () => {
    await dm("guide"); await dm("why?"); await dm("no thanks"); await dm("hello?");
    expect(sent).toEqual(["bree dm ann: What's your email?", `bree dm ann: ${EMAIL_RETRY}`]);
  });
  it("switches when they type another keyword instead", async () => {
    flows.bree.push(flow({ id: "f2", keywords: ["price"], steps: [{ kind: "message", text: "It's $47" }] }));
    await dm("guide"); await dm("price");
    expect(sent.at(-1)).toBe("bree dm ann: It's $47");
  });
  it("does not treat a message weeks later as the answer", async () => {
    await dm("guide");
    people.get("bree-instagram:ann")!.updated_at = new Date(Date.now() - 8 * 86_400_000).toISOString();
    await dm("hi there");
    expect(sent).toHaveLength(1);
  });
});

describe("a DM", () => {
  it("ignores our own messages coming back", async () => {
    await dm("guide", "m1", "IG_BREE", true);
    expect(events.size).toBe(0);
  });
  it("stop ends everything until they ask again", async () => {
    await dm("guide"); await dm("STOP"); await comment("guide", "c9");
    expect(sent).toHaveLength(1);
    await dm("guide");
    expect(sent).toHaveLength(2);
  });
  it("sends a step once when two answers land together", async () => {
    flows.bree = [flow({ steps: [{ kind: "ask", text: "Ready?" }, { kind: "message", text: "Go" }] })];
    await dm("guide");
    await Promise.all([dm("yes", "a"), dm("yes!", "b")]);
    expect(sent.filter((s) => s.endsWith(": Go"))).toHaveLength(1);
  });
  it("tries the same step again after a failed send", async () => {
    flows.bree = [emailFlow];
    await dm("guide");
    fails = true; await dm("ann@example.com");
    fails = false; await dm("ann@example.com");
    expect(sent.at(-1)).toContain("Thanks!");
  });
});

describe("keywords", () => {
  it("match whole words only", () => {
    expect(hasKeyword("the guidelines", "guide")).toBe(false);
    expect(hasKeyword("Free   GUIDE?", "free guide")).toBe(true);
  });
  it("prefer the longer one, with every-comment as the fallback", () => {
    const list = [flow({ id: "any", any_comment: true, keywords: [] }), flow(), flow({ id: "long", keywords: ["free guide"] })];
    expect(pickFlow(list, "instagram", "comment", "free guide")?.id).toBe("long");
    expect(pickFlow(list, "instagram", "comment", "love this")?.id).toBe("any");
    expect(pickFlow(list, "instagram", "dm", "love this")).toBeNull();
  });
});

it("names what is wrong with a flow", () => {
  expect(flowProblems(flow())).toEqual([]);
  expect(flowProblems(flow({ keywords: ["!!"], steps: [{ kind: "message", text: "x", link: "example.com" }] })))
    .toEqual(["Add at least one keyword.", "DMs need a keyword.", "Message 1 needs a full link that starts with https://"]);
  expect(flowProblems(flow({ steps: [{ kind: "ask", text: "😀".repeat(251) }] })))
    .toEqual(["Message 1 is too long for Instagram."]);
  expect(flowProblems(flow({ platforms: ["threads"], steps: [], comment_replies: ["x".repeat(501)] })))
    .toEqual(["Public answer 1 is too long for Threads."]);
  expect(flowProblems(flow({ platforms: ["threads", "tiktok"], steps: [], comment_replies: [] })))
    .toEqual(["Write the public answer for Threads, TikTok."]);
});

it("accepts Meta's signature and nothing else", async () => {
  const good = `sha256=${createHmac("sha256", "s3cret").update("{}").digest("hex")}`;
  expect(await signatureOk("{}", good, "s3cret")).toBe(true);
  expect(await signatureOk("{ }", good, "s3cret")).toBe(false);
  expect(await signatureOk("{}", null, "s3cret")).toBe(false);
  expect(await signatureOk("{}", good, "")).toBe(false);
});
