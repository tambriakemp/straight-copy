import { bearer, call, type Tokens, type Who } from "./http.ts";
import type { Comment } from "./handle.ts";

const HOST = "https://graph.threads.net";
const V = `${HOST}/v1.0`;
/** Only the latest posts are watched; there is no "all replies" call. */
const POSTS = 15;

export async function who(token: string): Promise<Who> {
  const me = await call<{ id: string; username?: string }>(`${V}/me?fields=id,username`, bearer(token));
  return { id: me.id, username: me.username ?? null };
}

export const refresh = (token: string) =>
  call<Tokens>(`${HOST}/refresh_access_token?grant_type=th_refresh_token&access_token=${encodeURIComponent(token)}`, {});

interface Reply { id: string; text?: string; username?: string; timestamp: string; is_reply_owned_by_me?: boolean }

export async function commentsSince(token: string, since: Date): Promise<Comment[]> {
  const posts = await call<{ data?: Array<{ id: string }> }>(`${V}/me/threads?fields=id&limit=${POSTS}`, bearer(token));
  const all = await Promise.all((posts.data ?? []).map((p) => call<{ data?: Reply[] }>(
    `${V}/${p.id}/replies?fields=id,text,username,timestamp,is_reply_owned_by_me&reverse=true`, bearer(token))));
  return all.flatMap((r) => r.data ?? [])
    .filter((r) => !r.is_reply_owned_by_me && new Date(r.timestamp) >= since)
    // Threads gives a handle and no id, so the handle is who they are here.
    .map((r) => ({ id: r.id, text: r.text ?? "", from: r.username ?? null, username: r.username ?? null }));
}

export async function reply(token: string, c: Comment, text: string): Promise<void> {
  const draft = await call<{ id: string }>(`${V}/me/threads`, bearer(token),
    { media_type: "TEXT", text, reply_to_id: c.id });
  await call(`${V}/me/threads_publish`, bearer(token), { creation_id: draft.id });
}
