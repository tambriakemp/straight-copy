// Indexing the OneDrive folder.
//
// The rule this whole feature rests on: it READS. Nothing here writes to
// OneDrive, and the scope the connection asks for (Files.Read) could not
// if it tried. A wiki was deleted from this repo in December for going
// stale because it was a second place to put things; this is a mirror of
// the first place, so there is nothing to keep in step.
//
// The shape of the drive decides how it works. 95 GB in the folder, of
// which 92.6 is 05 Clients and 67 is Past alone — but the DOCUMENTS
// weigh about 18 MB. So: walk everything for metadata, and pull content
// only for the text formats, under a cap. A video is in the index and in
// the map; you just cannot search inside it, and skip_reason says so
// rather than leaving it looking empty.
//
// Breadth-first with an explicit queue rather than recursion, because the
// depth of someone's folders is not a thing to trust a call stack with.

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

const PROVIDER = "microsoft_onedrive";

/** Which files are worth reading the words out of. Everything else is
 *  indexed by name, path and size — findable, not searchable. */
const TEXT_EXT = new Set([
  "md", "markdown", "txt", "csv", "json", "yaml", "yml", "html", "htm",
  "xml", "rtf", "log", "ts", "tsx", "js", "sql",
]);

/** A 4 MB transcript helps nobody in a search result, and pulling one
 *  down costs the same whether it is read or not. */
const MAX_CONTENT_BYTES = 400_000;
/** Enough to walk a large drive without running past the function's own
 *  time limit. The run reports when it stops early. */
const MAX_ITEMS = 4000;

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

async function secret(db: Db, key: string): Promise<string | null> {
  const { data } = await db.from("app_secrets").select("value").eq("key", key).maybeSingle();
  return (data as { value?: string } | null)?.value ?? null;
}

/** A usable Graph token, refreshing first if the one we hold is spent. */
async function accessToken(db: Db): Promise<string> {
  const { data: rowRaw } = await db.from("oauth_tokens")
    .select("access_token, refresh_token, expires_at").eq("provider", PROVIDER).maybeSingle();
  const row = rowRaw as {
    access_token?: string; refresh_token?: string | null; expires_at?: string | null;
  } | null;
  if (!row?.access_token) throw new Error("OneDrive is not connected — connect it in Settings → Connections.");

  const spent = !row.expires_at || new Date(row.expires_at).getTime() - Date.now() < 60_000;
  if (!spent) return row.access_token;
  if (!row.refresh_token) throw new Error("The stored token has expired and there is no refresh token. Reconnect OneDrive.");

  const clientId = await secret(db, `${PROVIDER}_client_id`);
  const clientSecret = await secret(db, `${PROVIDER}_client_secret`);
  if (!clientId || !clientSecret) {
    throw new Error("The OneDrive client ID or secret is not set in Settings → Connections.");
  }

  const res = await fetch("https://login.microsoftonline.com/common/oauth2/v2.0/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: row.refresh_token,
      client_id: clientId,
      client_secret: clientSecret,
    }).toString(),
  });
  const tok = await res.json() as {
    access_token?: string; refresh_token?: string; expires_in?: number;
    error?: string; error_description?: string;
  };
  if (!tok.access_token) {
    throw new Error(tok.error_description ?? tok.error ?? "Microsoft would not refresh the token.");
  }
  await db.from("oauth_tokens").update({
    access_token: tok.access_token,
    ...(tok.refresh_token ? { refresh_token: tok.refresh_token } : {}),
    expires_at: tok.expires_in ? new Date(Date.now() + tok.expires_in * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  }).eq("provider", PROVIDER);
  return tok.access_token;
}

interface GraphItem {
  id: string;
  name: string;
  size?: number;
  webUrl?: string;
  lastModifiedDateTime?: string;
  folder?: { childCount?: number };
  file?: { mimeType?: string };
  parentReference?: { driveId?: string };
  "@microsoft.graph.downloadUrl"?: string;
}

async function graph<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    throw new Error(`Microsoft Graph refused (HTTP ${res.status}): ${(await res.text()).slice(0, 300)}`);
  }
  return await res.json() as T;
}

export function extensionOf(name: string): string | null {
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return null;
  return name.slice(dot + 1).toLowerCase();
}

/** Strip the markup out of an HTML file so its words are searchable and
 *  its tags are not. Crude on purpose — this is a search index, not a
 *  renderer. */
export function plainText(raw: string, ext: string | null): string {
  let text = raw;
  if (ext === "html" || ext === "htm" || ext === "xml") {
    text = text.replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ");
  }
  return text.replace(/\s+/g, " ").trim();
}

/** Which documents a piece of text names.
 *
 *  Exact filename match, case-insensitively, and only for names long
 *  enough to mean something — "a.md" or "notes" would link half the
 *  drive to itself and the map would be a ball of string. */
export function mentionedIds(
  text: string, byName: Map<string, string[]>, selfId: string,
): Map<string, number> {
  const out = new Map<string, number>();
  const hay = text.toLowerCase();
  for (const [name, ids] of byName) {
    if (name.length < 6) continue;
    let from = 0;
    let count = 0;
    for (;;) {
      const at = hay.indexOf(name, from);
      if (at === -1) break;
      count++;
      from = at + name.length;
      if (count >= 20) break;
    }
    if (!count) continue;
    for (const id of ids) {
      if (id === selfId) continue;
      out.set(id, (out.get(id) ?? 0) + count);
    }
  }
  return out;
}

interface Row {
  provider: string;
  item_id: string;
  drive_id: string | null;
  path: string;
  parent_path: string | null;
  name: string;
  ext: string | null;
  mime: string | null;
  size_bytes: number | null;
  is_folder: boolean;
  web_url: string | null;
  modified_at: string | null;
  content: string | null;
  skip_reason: string | null;
  indexed_at: string;
  updated_at: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const db = serviceClient();
  const who = await requireAdmin(req, db);
  if (who instanceof Response) return who;

  let body: { root?: string; max_items?: number };
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  // The folder to index, by name under the drive root. Named rather than
  // assumed, because indexing somebody's whole OneDrive is a different
  // and much worse idea than indexing one working folder.
  const rootName = (body.root ?? "Cre8 Visions").trim();
  const maxItems = Math.min(MAX_ITEMS, Math.max(50, body.max_items ?? MAX_ITEMS));

  const started = Date.now();
  let token: string;
  try {
    token = await accessToken(db);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db.from("oauth_connections").update({
      last_error: message.slice(0, 500), updated_at: new Date().toISOString(),
    }).eq("provider", PROVIDER);
    return json({ error: message }, 400);
  }

  const issues: string[] = [];
  const rows: Row[] = [];
  const now = new Date().toISOString();

  try {
    // The root folder, by name under the drive root.
    const root = await graph<GraphItem>(
      `https://graph.microsoft.com/v1.0/me/drive/root:/${encodeURIComponent(rootName)}`,
      token,
    );
    const driveId = root.parentReference?.driveId ?? null;

    const queue: { id: string; path: string }[] = [{ id: root.id, path: "" }];
    let seen = 0;

    while (queue.length && seen < maxItems) {
      const folder = queue.shift()!;
      let next: string | null =
        `https://graph.microsoft.com/v1.0/me/drive/items/${folder.id}/children`
        + "?$top=200&$select=id,name,size,webUrl,lastModifiedDateTime,folder,file,parentReference";

      while (next && seen < maxItems) {
        const page: { value?: GraphItem[]; "@odata.nextLink"?: string } =
          await graph(next, token);

        for (const item of page.value ?? []) {
          if (seen >= maxItems) break;
          seen++;
          const path = `${folder.path}/${item.name}`;
          const isFolder = !!item.folder;
          const ext = isFolder ? null : extensionOf(item.name);

          let content: string | null = null;
          let skip: string | null = null;

          if (isFolder) {
            queue.push({ id: item.id, path });
          } else if (!ext || !TEXT_EXT.has(ext)) {
            skip = "unsupported";
          } else if ((item.size ?? 0) > MAX_CONTENT_BYTES) {
            skip = "too_large";
          } else {
            // The download URL is pre-authorised and short-lived, which
            // is why it is fetched without the bearer token.
            try {
              const withUrl = await graph<GraphItem>(
                `https://graph.microsoft.com/v1.0/me/drive/items/${item.id}`
                + "?$select=id,@microsoft.graph.downloadUrl",
                token,
              );
              const dl = withUrl["@microsoft.graph.downloadUrl"];
              if (!dl) {
                skip = "download_failed";
              } else {
                const res = await fetch(dl);
                if (!res.ok) skip = "download_failed";
                else content = plainText(await res.text(), ext).slice(0, MAX_CONTENT_BYTES);
              }
            } catch (e) {
              skip = "download_failed";
              issues.push(`${path}: ${e instanceof Error ? e.message : e}`);
            }
          }

          rows.push({
            provider: PROVIDER,
            item_id: item.id,
            drive_id: item.parentReference?.driveId ?? driveId,
            path,
            parent_path: folder.path || "/",
            name: item.name,
            ext,
            mime: item.file?.mimeType ?? null,
            size_bytes: item.size ?? null,
            is_folder: isFolder,
            web_url: item.webUrl ?? null,
            modified_at: item.lastModifiedDateTime ?? null,
            content,
            skip_reason: skip,
            indexed_at: now,
            updated_at: now,
          });
        }
        next = page["@odata.nextLink"] ?? null;
      }
    }

    if (queue.length) {
      issues.push(
        `Stopped at ${maxItems} items with ${queue.length} folder(s) still to walk. `
        + "Run it again, or raise max_items.",
      );
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db.from("oauth_connections").update({
      last_error: message.slice(0, 500), updated_at: new Date().toISOString(),
    }).eq("provider", PROVIDER);
    return json({ error: message }, 502);
  }

  if (!rows.length) {
    return json({ ok: true, indexed: 0, note: `Nothing found under "${rootName}".`, issues });
  }

  // Upsert in batches. One statement with two thousand rows in it is a
  // statement that times out on a slow day and leaves nothing written.
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db.from("kb_documents")
      .upsert(rows.slice(i, i + 200), { onConflict: "provider,item_id" });
    if (error) return json({ error: `Could not store the index: ${error.message}` }, 500);
  }

  // Anything we did not see has left the drive. Only when the walk
  // finished — pruning after a run that stopped early would delete the
  // half of the drive we never got to.
  let removed = 0;
  if (!issues.some((i) => i.startsWith("Stopped at"))) {
    const { count } = await db.from("kb_documents").delete({ count: "exact" })
      .eq("provider", PROVIDER).lt("indexed_at", now);
    removed = count ?? 0;
  }

  // --- the graph
  const { data: storedRaw } = await db.from("kb_documents")
    .select("id, item_id, name, path, parent_path, is_folder, content")
    .eq("provider", PROVIDER);
  const stored = (storedRaw ?? []) as {
    id: string; item_id: string; name: string; path: string;
    parent_path: string | null; is_folder: boolean; content: string | null;
  }[];

  const idByPath = new Map(stored.map((d) => [d.path, d.id]));
  const idsByName = new Map<string, string[]>();
  for (const d of stored) {
    if (d.is_folder) continue;
    const key = d.name.toLowerCase();
    idsByName.set(key, [...(idsByName.get(key) ?? []), d.id]);
  }

  const links: { source_id: string; target_id: string; kind: string; weight: number }[] = [];
  for (const d of stored) {
    const parentId = d.parent_path ? idByPath.get(d.parent_path) : undefined;
    if (parentId && parentId !== d.id) {
      links.push({ source_id: parentId, target_id: d.id, kind: "contains", weight: 1 });
    }
    if (d.content) {
      for (const [targetId, weight] of mentionedIds(d.content, idsByName, d.id)) {
        links.push({ source_id: d.id, target_id: targetId, kind: "mentions", weight });
      }
    }
  }

  await db.from("kb_links").delete().gte("weight", 0);
  for (let i = 0; i < links.length; i += 500) {
    const { error } = await db.from("kb_links")
      .upsert(links.slice(i, i + 500), { onConflict: "source_id,target_id,kind" });
    if (error) issues.push(`Links: ${error.message}`);
  }

  await db.from("oauth_connections").update({
    last_sync_at: new Date().toISOString(),
    last_error: issues.length ? issues.join(" · ").slice(0, 500) : null,
    updated_at: new Date().toISOString(),
  }).eq("provider", PROVIDER);

  return json({
    ok: true,
    root: rootName,
    indexed: rows.length,
    folders: rows.filter((r) => r.is_folder).length,
    withText: rows.filter((r) => r.content).length,
    removed,
    links: links.length,
    seconds: Math.round((Date.now() - started) / 1000),
    issues,
  });
});
