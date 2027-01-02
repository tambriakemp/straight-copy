// The Instagram calls. "Instagram API with Instagram Login", so the host is
// graph.instagram.com and no Facebook Page is involved.
const BASE = "https://graph.instagram.com";
const V = `${BASE}/v26.0`;

/** Throws Instagram's own words — "outside of allowed window" and the like
 *  are the useful part, and they go straight into the Activity tab. */
export async function call<T>(token: string, url: string, body?: unknown, method?: string): Promise<T> {
  const res = await fetch(url, {
    method: method ?? (body ? "POST" : "GET"),
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10_000),
  });
  const out = await res.json().catch(() => ({})) as T & { error?: { message?: string } };
  if (!res.ok || out.error) throw new Error(out.error?.message ?? `Instagram answered ${res.status}`);
  return out;
}

export const me = (token: string) =>
  call<{ user_id?: string; username?: string; account_type?: string }>(
    token, `${V}/me?fields=user_id,username,account_type`);

export const subscribe = (token: string) =>
  call(token, `${V}/me/subscribed_apps?subscribed_fields=comments,messages`, undefined, "POST");

export const unsubscribe = (token: string) =>
  call(token, `${V}/me/subscribed_apps`, undefined, "DELETE");

export const sendMessage = (
  token: string, igUserId: string, recipient: { id: string } | { comment_id: string }, text: string,
) => call<{ recipient_id?: string }>(token, `${V}/${igUserId}/messages`, { recipient, message: { text } });

export const replyToComment = (token: string, commentId: string, text: string) =>
  call(token, `${V}/${commentId}/replies`, { message: text });

/** The refresh endpoint takes the token in the query string; there is no
 *  header form of it. Never log this URL. */
export const refresh = (token: string) =>
  call<{ access_token: string; expires_in: number }>(
    token, `${BASE}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`);
