// Turning a transcript into the summary Bree actually wants.
//
// The shape is the thing here, and it is not the generic one. A default
// "Summary / Action items / Next steps" template tells you a meeting
// happened. The Plaud-style shape Bree named states the FINDING in the
// heading — "Booking integration — the block is on her side" — and puts
// the evidence under it. You can read the headings alone a week later and
// know what the call was.
//
// So the model is not asked for prose. It is given a tool whose argument
// shape IS that structure, which means the page never has to parse a
// document and a section can never arrive without its finding.
//
// It runs as a function rather than from the browser for the ordinary
// reason: the gateway key. It is also where the action items are first
// written, but NOT where they are pushed to the board — a model should
// not be able to create work on the agency board without Bree seeing the
// item first. That push is a button on the page.

import { createClient } from "npm:@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function serviceClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}
type Db = ReturnType<typeof serviceClient>;

async function requireAdmin(req: Request, db: Db): Promise<{ userId: string } | Response> {
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
  const token = auth.slice(7).trim();
  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } },
  );
  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data?.user) return json({ error: "Unauthorized" }, 401);
  const { data: admin } = await db.from("admin_users")
    .select("id").eq("user_id", data.user.id).maybeSingle();
  if (!admin) return json({ error: "Forbidden" }, 403);
  return { userId: data.user.id };
}

// The argument shape IS the summary. Required fields are required because
// a section without its finding, or a bullet without its label, is the
// generic summary this exists to avoid.
const SUMMARY_TOOL = {
  type: "function",
  function: {
    name: "write_summary",
    description: "Write the meeting summary in the house shape.",
    parameters: {
      type: "object",
      properties: {
        headline: {
          type: "string",
          description:
            "Two or three sentences a reader could act on without reading further. "
            + "What was decided, what is blocked, and on whom. No preamble.",
        },
        key_points: {
          type: "array",
          description: "Three to six things worth seeing at a glance, from THIS call only.",
          items: {
            type: "object",
            properties: {
              title: { type: "string", description: "A short statement of the point, not a topic label." },
              detail: { type: "string", description: "One or two sentences of evidence from the call." },
              tag: { type: "string", description: "One or two words: Decision, Risk, Money, Timeline, Ask, Next step." },
            },
            required: ["title", "detail", "tag"],
            additionalProperties: false,
          },
        },
        sections: {
          type: "array",
          description: "Themed sections, in the order the call made them matter.",
          items: {
            type: "object",
            properties: {
              heading: {
                type: "string",
                description:
                  "States the FINDING, not the topic. 'Booking integration — the block is on her side', "
                  + "never 'Booking integration'.",
              },
              framing: { type: "string", description: "One or two sentences setting up why this mattered." },
              bullets: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string", description: "Two or three words, the point of the bullet." },
                    text: { type: "string", description: "The detail, in one sentence." },
                  },
                  required: ["label", "text"],
                  additionalProperties: false,
                },
              },
            },
            required: ["heading", "framing", "bullets"],
            additionalProperties: false,
          },
        },
        action_items: {
          type: "array",
          description:
            "Only what someone actually committed to. If nobody committed to anything, return an empty list "
            + "rather than inventing follow-ups.",
          items: {
            type: "object",
            properties: {
              text: { type: "string", description: "The action, starting with a verb." },
              owner: { type: "string", description: "Who owns it, as named on the call. Empty if nobody said." },
              due: { type: "string", description: "What was said about timing, verbatim-ish. Empty if nothing was." },
            },
            required: ["text", "owner", "due"],
            additionalProperties: false,
          },
        },
      },
      required: ["headline", "key_points", "sections", "action_items"],
      additionalProperties: false,
    },
  },
} as const;

const SYSTEM = [
  "You summarise one meeting from its transcript, for the person who was in it.",
  "",
  "Write every heading as a finding. 'Pricing — she will not go past $4k this quarter' tells the",
  "reader something; 'Pricing' does not. The same goes for a key point: state the point, do not",
  "name the topic.",
  "",
  "Everything you write must be traceable to something said on the call. Do not add advice, do not",
  "add context from outside it, and do not smooth over a disagreement into a decision. Where the",
  "call left something unresolved, say that it was left unresolved.",
  "",
  "An action item exists only where someone committed to doing something. 'We should look at that",
  "sometime' is not one. An empty list is a correct answer and a far better one than an invented",
  "follow-up, which costs the reader a real task on a real board.",
  "",
  "Plain words. No corporate register, no 'circle back', no 'align', no 'leverage'.",
].join("\n");

// A transcript long past the useful window costs latency and adds little:
// the end of a call is where the commitments are, so keep the tail.
const MAX_CHARS = 120_000;

function trim(transcript: string): { text: string; trimmed: boolean } {
  if (transcript.length <= MAX_CHARS) return { text: transcript, trimmed: false };
  return { text: transcript.slice(transcript.length - MAX_CHARS), trimmed: true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const db = serviceClient();
  const who = await requireAdmin(req, db);
  if (who instanceof Response) return who;

  let body: { event_id?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Body must be JSON" }, 400);
  }
  const eventId = body.event_id;
  if (!eventId) return json({ error: "No event_id" }, 400);

  const key = Deno.env.get("LOVABLE_API_KEY");
  if (!key) return json({ error: "LOVABLE_API_KEY is not set for this project." }, 500);

  const { data: evRaw } = await db.from("calendar_events")
    .select("id, title, starts_at, ends_at, attendees, location")
    .eq("id", eventId).maybeSingle();
  const ev = evRaw as {
    title?: string | null; starts_at?: string | null;
    attendees?: { name?: string | null; email?: string | null }[] | null;
  } | null;
  if (!ev) return json({ error: "No such meeting." }, 404);

  const { data: noteRaw } = await db.from("meeting_notes")
    .select("transcript").eq("event_id", eventId).maybeSingle();
  const transcript = (noteRaw as { transcript?: string | null } | null)?.transcript ?? "";
  if (transcript.trim().length < 200) {
    // Below this there is nothing to summarise and the model will pad.
    return json({
      error: "There is no transcript on this meeting yet, or it is too short to summarise.",
    }, 400);
  }

  const { text, trimmed } = trim(transcript);
  const people = (ev.attendees ?? [])
    .map((a) => a?.name || a?.email).filter(Boolean).join(", ");

  const user = [
    `Meeting: ${ev.title ?? "Untitled"}`,
    ev.starts_at ? `When: ${ev.starts_at}` : null,
    people ? `Who was invited: ${people}` : null,
    trimmed ? "NOTE: the transcript was long; what follows is its last portion." : null,
    "",
    "Transcript:",
    text,
  ].filter(Boolean).join("\n");

  const model = "google/gemini-2.5-pro";
  let summary: Record<string, unknown>;
  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
        tools: [SUMMARY_TOOL],
        tool_choice: { type: "function", function: { name: "write_summary" } },
      }),
    });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
    const out = await res.json() as {
      choices?: { message?: { tool_calls?: { function?: { arguments?: string } }[] } }[];
    };
    const args = out.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    if (!args) throw new Error("The model returned no summary.");
    summary = JSON.parse(args) as Record<string, unknown>;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    // Written down, so the page can say what happened on a later visit
    // rather than looking like it was never asked.
    await db.from("meeting_notes").update({
      summary_error: message.slice(0, 500), updated_at: new Date().toISOString(),
    }).eq("event_id", eventId);
    return json({ error: `Could not summarise: ${message}` }, 502);
  }

  const rawItems = Array.isArray(summary.action_items) ? summary.action_items : [];
  // Ids assigned here, not in the browser, so ticking one off or pushing
  // it to the board survives a reload and a second summarise.
  const actionItems = rawItems.map((item) => {
    const o = (item ?? {}) as Record<string, unknown>;
    return {
      id: crypto.randomUUID(),
      text: typeof o.text === "string" ? o.text : "",
      owner: typeof o.owner === "string" ? o.owner : "",
      due: typeof o.due === "string" ? o.due : "",
      task_id: null as string | null,
    };
  }).filter((i) => i.text.trim().length > 0);

  delete summary.action_items;

  const { error } = await db.from("meeting_notes").update({
    summary,
    summary_model: model,
    summarised_at: new Date().toISOString(),
    summary_error: null,
    action_items: actionItems,
    updated_at: new Date().toISOString(),
  }).eq("event_id", eventId);
  if (error) return json({ error: `Could not store the summary: ${error.message}` }, 500);

  return json({ ok: true, model, action_items: actionItems.length, trimmed });
});
