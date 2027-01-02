import { bearer, call, type Tokens, type Who } from "./http.ts";
import type { Comment } from "./handle.ts";

const API = "https://www.googleapis.com/youtube/v3";
const TOKEN = "https://oauth2.googleapis.com/token";
const PAGES = 4;

export const authUrl = (clientId: string, redirect: string, state: string) =>
  `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: clientId, redirect_uri: redirect, state, response_type: "code",
    scope: "https://www.googleapis.com/auth/youtube.force-ssl",
    // Both are needed to be given a refresh token every time, not only the first.
    access_type: "offline", prompt: "consent",
  })}`;

export const exchange = (client_id: string, client_secret: string, code: string, redirect_uri: string) =>
  call<Tokens>(TOKEN, {}, new URLSearchParams({
    client_id, client_secret, code, redirect_uri, grant_type: "authorization_code",
  }));

export const refresh = (client_id: string, client_secret: string, refresh_token: string) =>
  call<Tokens>(TOKEN, {}, new URLSearchParams({
    client_id, client_secret, refresh_token, grant_type: "refresh_token",
  }));

export async function who(token: string): Promise<Who> {
  const out = await call<{ items?: Array<{ id: string; snippet?: { title?: string; customUrl?: string } }> }>(
    `${API}/channels?part=snippet&mine=true`, bearer(token));
  const mine = out.items?.[0];
  if (!mine) throw new Error("That Google account has no YouTube channel.");
  return { id: mine.id, username: mine.snippet?.customUrl?.replace(/^@/, "") ?? mine.snippet?.title ?? null };
}

interface Thread {
  snippet: { topLevelComment: { id: string; snippet: {
    textDisplay?: string; authorDisplayName?: string; authorChannelId?: { value?: string }; publishedAt: string;
  } } };
}

/** One quota unit a page, out of 10,000 a day shared by every channel. */
export async function commentsSince(token: string, channelId: string, since: Date): Promise<Comment[]> {
  const found: Comment[] = [];
  let page = "";
  for (let i = 0; i < PAGES; i++) {
    const out = await call<{ items?: Thread[]; nextPageToken?: string }>(
      `${API}/commentThreads?${new URLSearchParams({
        part: "snippet", allThreadsRelatedToChannelId: channelId, order: "time",
        textFormat: "plainText", maxResults: "100", ...(page ? { pageToken: page } : {}),
      })}`, bearer(token));
    const rows = (out.items ?? []).map((t) => t.snippet.topLevelComment);
    for (const { id, snippet: s } of rows) {
      if (new Date(s.publishedAt) < since) return found;
      found.push({
        id, text: s.textDisplay ?? "", from: s.authorChannelId?.value ?? null,
        username: s.authorDisplayName?.replace(/^@/, "") ?? null,
      });
    }
    if (!out.nextPageToken) return found;
    page = out.nextPageToken;
  }
  return found;
}

/** Fifty quota units each, so about 190 replies a day across every channel. */
export const reply = (token: string, c: Comment, text: string) =>
  call(`${API}/comments?part=snippet`, bearer(token), { snippet: { parentId: c.id, textOriginal: text } });
