// TikTok's Accounts API. Written from its documentation and never run: TikTok
// gives no access at all until it has approved the company and the app.
import { call, type Tokens, type Who } from "./http.ts";
import type { Comment } from "./handle.ts";

const API = "https://business-api.tiktok.com/open_api/v1.3";
const VIDEOS = 10;
const auth = (token: string) => ({ "Access-Token": token });
const SCOPES = "user.info.basic,user.info.username,video.list,comment.list,comment.list.manage";

export const authUrl = (clientId: string, redirect: string, state: string) =>
  `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({
    client_key: clientId, redirect_uri: redirect, state, response_type: "code", scope: SCOPES,
  })}`;

type Granted = Tokens & { open_id: string };

export const exchange = async (client_id: string, client_secret: string, auth_code: string, redirect_uri: string) =>
  (await call<{ data: Granted }>(`${API}/tt_user/oauth2/token/`, {}, {
    client_id, client_secret, auth_code, redirect_uri, grant_type: "authorization_code",
  })).data;

export const refresh = async (client_id: string, client_secret: string, refresh_token: string) =>
  (await call<{ data: Granted }>(`${API}/tt_user/oauth2/refresh_token/`, {}, {
    client_id, client_secret, refresh_token, grant_type: "refresh_token",
  })).data;

const query = (o: Record<string, string | string[]>) => new URLSearchParams(
  Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? JSON.stringify(v) : v]));

export async function who(token: string, openId: string): Promise<Who> {
  const out = await call<{ data?: { username?: string } }>(
    `${API}/business/get/?${query({ business_id: openId, fields: ["username"] })}`, auth(token));
  return { id: openId, username: out.data?.username ?? null };
}

interface Row {
  comment_id: string; text?: string; create_time: string | number;
  user_id?: string; unique_identifier?: string; username?: string; owner?: boolean;
}

export async function commentsSince(token: string, openId: string, since: Date): Promise<Comment[]> {
  const videos = await call<{ data?: { videos?: Array<{ item_id: string }> } }>(
    `${API}/business/video/list/?${query({ business_id: openId, fields: ["item_id"], max_count: String(VIDEOS) })}`, auth(token));
  const all = await Promise.all((videos.data?.videos ?? []).map(async ({ item_id }) => {
    const out = await call<{ data?: { comments?: Row[] } }>(`${API}/business/comment/list/?${query({
      business_id: openId, video_id: item_id, max_count: "30", sort_field: "create_time", sort_order: "desc",
    })}`, auth(token));
    return (out.data?.comments ?? []).map((row) => ({ row, post: item_id }));
  }));
  return all.flat()
    .filter(({ row }) => !row.owner && Number(row.create_time) * 1000 >= since.getTime())
    .map(({ row, post }) => ({
      id: row.comment_id, text: row.text ?? "", post,
      from: row.unique_identifier ?? row.user_id ?? row.username ?? null, username: row.username ?? null,
    }));
}

export const reply = (token: string, openId: string, c: Comment, text: string) =>
  call(`${API}/business/comment/reply/create/`, auth(token),
    { business_id: openId, video_id: c.post, comment_id: c.id, text });
