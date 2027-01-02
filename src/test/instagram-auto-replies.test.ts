// Pretend comments and DMs, run through the code the webhook runs. Only the
// database and Instagram itself are stood in for.
import { describe, it, expect, beforeEach } from "vitest";
import { createHmac } from "node:crypto";
import {
  flowProblems, hasKeyword, pickFlow, EMAIL_RETRY, type Flow,
} from "../../supabase/functions/_shared/instagram/flow";
import {
  handleDelivery, type Business, type EventResult, type Instagram, type Person, type Store,
} from "../../supabase/functions/_shared/instagram/handle";
import { signatureOk } from "../../supabase/functions/_shared/instagram/signature";

const flow = (over: Partial<Flow> = {}): Flow => ({
  id: "f1", name: "Guide", enabled: true, on_comment: true, on_dm: true, any_comment: false,
  keywords: ["guide"], public_replies: ["Sent!"],
  steps: [{ kind: "message", text: "Here it is", link: "https://example.com/g" }], ...over,
});
const emailFlow = flow({
  steps: [
    { kind: "ask_email", text: "What's your email?" },
    { kind: "message", text: "Thanks!", link: "https://example.com/g" },
  ],
});

const businesses: Business[] = [
  { id: "bree", ig_user_id: "IG_BREE", enabled: true },
  { id: "yolk", ig_user_id: "IG_YOLK", enabled: true },
];
let flows: Record<string, Flow[]>;
let people: Map<string, Person & { email?: string }>;
let events: Map<string, { biz: string; key: string; result?: EventResult }>;
let sent: string[];
let dmFails: boolean;
let n: number;

const store: Store = {
  business: async (ig) => businesses.find((b) => b.ig_user_id === ig) ?? null,
  claim: async (biz, key) => {
    if ([...events.values()].some((e) => e.key === key)) return null;
    const id = `e${++n}`;
    events.set(id, { biz, key });
    return id;
  },
  finish: async (id, result) => { events.get(id)!.result = result; },
  flows: async (biz) => flows[biz] ?? [],
  person: async (biz, s) => { const p = people.get(`${biz}:${s}`); return p ? { ...p } : null; },
  createPerson: async (biz, s, username) => {
    const p: Person = {
      id: `${biz}:${s}`, username, opted_out: false, flow_id: null, position: null,
      updated_at: new Date().toISOString(), version: 0,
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
  sentRecently: async (biz, s, f) => [...events.values()].some((e) => e.biz === biz &&
    e.result?.outcome === "sent" && e.result.scoped_id === s && e.result.flow_id === f),
};
const ig: Instagram = {
  privateReply: async (b, c, t) => { if (dmFails) throw new Error("outside window"); sent.push(`${b.id} private ${c}: ${t}`); return "ann"; },
  publicReply: async (b, c, t) => { sent.push(`${b.id} public ${c}: ${t}`); },
  dm: async (b, to, t) => { if (dmFails) throw new Error("outside window"); sent.push(`${b.id} dm ${to}: ${t}`); },
};

const comment = (text: string, id = "c1", from = "ann", acct = "IG_BREE") => handleDelivery({
  object: "instagram",
  entry: [{ id: acct, changes: [{ field: "comments", value: { id, text, from: { id: from, username: from } } }] }],
}, store, ig);
const dm = (text: string, mid = `m${++n}`, acct = "IG_BREE", echo = false) => handleDelivery({
  object: "instagram",
  entry: [{ id: acct, messaging: [{ sender: { id: "ann" }, message: { mid, text, is_echo: echo } }] }],
}, store, ig);
const outcomes = () => [...events.values()].map((e) => e.result?.outcome);

beforeEach(() => {
  flows = { bree: [flow()], yolk: [flow({ id: "y1", keywords: ["eggs"] })] };
  people = new Map(); events = new Map(); sent = []; dmFails = false; n = 0;
  businesses.forEach((b) => { b.enabled = true; });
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
    dmFails = true;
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

describe("the businesses", () => {
  it("never answer with each other's keywords", async () => {
    await comment("guide", "c1", "ann", "IG_YOLK"); await comment("eggs", "c2");
    expect(sent).toEqual([]);
    await comment("eggs", "c3", "ann", "IG_YOLK");
    expect(sent.every((s) => s.startsWith("yolk"))).toBe(true);
  });
  it("send nothing while switched off, and keep no text", async () => {
    businesses[0].enabled = false;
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
    expect(people.get("bree:ann")?.email).toBe("ann@example.com");
    expect(sent.at(-1)).toContain("https://example.com/g");
    expect(people.get("bree:ann")?.position).toBeNull();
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
    people.get("bree:ann")!.updated_at = new Date(Date.now() - 8 * 86_400_000).toISOString();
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
    dmFails = true; await dm("ann@example.com");
    dmFails = false; await dm("ann@example.com");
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
    expect(pickFlow(list, "comment", "free guide")?.id).toBe("long");
    expect(pickFlow(list, "comment", "love this")?.id).toBe("any");
    expect(pickFlow(list, "dm", "love this")).toBeNull();
  });
});

it("names what is wrong with a flow", () => {
  expect(flowProblems(flow())).toEqual([]);
  expect(flowProblems(flow({ keywords: ["!!"], steps: [{ kind: "message", text: "x", link: "example.com" }] })))
    .toEqual(["Add at least one keyword.", "DMs need a keyword.", "Message 1 needs a full link that starts with https://"]);
  expect(flowProblems(flow({ steps: [{ kind: "ask", text: "😀".repeat(251) }] }))).toHaveLength(1);
});

it("accepts Meta's signature and nothing else", async () => {
  const good = `sha256=${createHmac("sha256", "s3cret").update("{}").digest("hex")}`;
  expect(await signatureOk("{}", good, "s3cret")).toBe(true);
  expect(await signatureOk("{ }", good, "s3cret")).toBe(false);
  expect(await signatureOk("{}", null, "s3cret")).toBe(false);
  expect(await signatureOk("{}", good, "")).toBe(false);
});
