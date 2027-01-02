// Instagram and Facebook, both on graph.facebook.com. Instagram connects by
// "Unified login", the only kind Meta gives an app made since late 2026:
// graph.instagram.com and its separate app secret do not work with it, and
// `/me` is a system user rather than the account, so the id is always spelled out.
import { bearer, call, type Tokens, type Who } from "./http.ts";
import type { Comment } from "./handle.ts";

type Site = "instagram" | "facebook";
const V = "https://graph.facebook.com/v27.0";
const FIELDS: Record<Site, string> = { instagram: "comments,messages", facebook: "feed,messages" };
const POSTS = 15;

export const sendMessage = (
  site: Site, token: string, accountId: string, recipient: { id: string } | { comment_id: string }, text: string,
) => call<{ recipient_id?: string }>(`${V}/${accountId}/messages`, bearer(token), {
  recipient, message: { text }, ...(site === "facebook" ? { messaging_type: "RESPONSE" } : {}),
});

export const replyToComment = (site: Site, token: string, commentId: string, text: string) =>
  call(`${V}/${commentId}/${site === "instagram" ? "replies" : "comments"}`, bearer(token), { message: text });

export const subscribe = (site: Site, token: string, accountId: string) =>
  call(`${V}/${accountId}/subscribed_apps?subscribed_fields=${FIELDS[site]}`, bearer(token), undefined, "POST");

export const unsubscribe = (token: string, accountId: string) =>
  call(`${V}/${accountId}/subscribed_apps`, bearer(token), undefined, "DELETE");

export async function who(site: Site, token: string, accountId: string): Promise<Who> {
  const field = site === "instagram" ? "username" : "name";
  const out = await call<{ id: string; username?: string; name?: string }>(`${V}/${accountId}?fields=id,${field}`, bearer(token));
  return { id: out.id, username: out[field] ?? null };
}

export interface Choice { id: string; name: string; access_token: string }

/** The Instagram accounts a token covers. It can be more than one. */
export async function instagramAccounts(token: string): Promise<Choice[]> {
  const out = await call<{ data?: Array<{ id: string; username: string }> }>(
    `${V}/me/assigned_instagram_accounts?fields=id,username`, bearer(token));
  return (out.data ?? []).map(({ id, username }) => ({ id, name: username, access_token: token }));
}

/**
 * The Pages a pasted token can manage. Traded for a long-lived one first:
 * Page tokens made from that do not expire, and ones made from the short kind
 * are dead within the hour.
 */
export async function facebookPages(token: string, appId: string, appSecret: string): Promise<Choice[]> {
  const long = await call<Tokens>(`${V}/oauth/access_token`, {}, new URLSearchParams({
    grant_type: "fb_exchange_token", client_id: appId, client_secret: appSecret, fb_exchange_token: token,
  }));
  const out = await call<{ data?: Choice[] }>(
    `${V}/me/accounts?fields=id,name,access_token&limit=100`, bearer(long.access_token));
  return out.data ?? [];
}

interface Row {
  id: string; text?: string; message?: string; username?: string;
  timestamp?: string; created_time?: string; from?: { id?: string; username?: string; name?: string };
}

/**
 * New comments on the latest posts, asked for rather than waited for. Meta
 * only sends comment notifications to an app it has approved for Advanced
 * Access; reading the comments on your own posts does not say that. Both can
 * run together, since a comment is only ever answered once.
 */
export async function commentsSince(site: Site, token: string, accountId: string, since: Date): Promise<Comment[]> {
  const path = site === "instagram"
    ? "media?fields=comments.limit(50){id,text,username,timestamp,from}"
    : "feed?fields=comments.limit(50).order(reverse_chronological){id,message,created_time,from}";
  const out = await call<{ data?: Array<{ comments?: { data?: Row[] } }> }>(
    `${V}/${accountId}/${path}&limit=${POSTS}`, bearer(token));
  return (out.data ?? []).flatMap((p) => p.comments?.data ?? [])
    .map((r) => ({ r, at: new Date(r.timestamp ?? r.created_time ?? 0) }))
    .filter(({ at }) => at >= since)
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .map(({ r }) => ({
      id: r.id, text: r.text ?? r.message ?? "", from: r.from?.id ?? null,
      username: r.username ?? r.from?.username ?? r.from?.name ?? null,
    }));
}
