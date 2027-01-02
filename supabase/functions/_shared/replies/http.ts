/** One JSON call. Throws the platform's own words — "outside of allowed
 *  window" and the like are the useful part, and they go straight into the
 *  Activity tab. The URL is never put in the error: some carry a token. */
export async function call<T>(
  url: string, headers: Record<string, string>, body?: unknown, method?: string,
): Promise<T> {
  const form = body instanceof URLSearchParams;
  const res = await fetch(url, {
    method: method ?? (body ? "POST" : "GET"),
    headers: { ...headers, ...(body && !form ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: form ? body : JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10_000),
  });
  const out = await res.json().catch(() => ({})) as T & {
    error?: { message?: string } | string; error_description?: string; code?: number; message?: string;
  };
  // TikTok answers 200 with a non-zero code.
  const failed = !res.ok || !!out.error || (typeof out.code === "number" && out.code !== 0);
  if (failed) {
    const nested = typeof out.error === "object" ? out.error?.message : undefined;
    throw new Error(nested ?? out.error_description ?? out.message ??
      (typeof out.error === "string" ? out.error : `The platform answered ${res.status}`));
  }
  return out;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** What connecting or renewing hands back. */
export interface Tokens {
  access_token: string;
  refresh_token?: string;
  /** Seconds. Left out when it does not expire. */
  expires_in?: number;
}
export interface Who { id: string; username: string | null }
