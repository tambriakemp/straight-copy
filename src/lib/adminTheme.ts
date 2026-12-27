// Dark / light for the admin surface.
//
// A module-level store rather than a React context, for one reason: the
// theme is read by the shell and written by two places that are nowhere
// near it in the tree (the avatar menu in the top bar, and Settings →
// Profile). A context would mean wrapping every admin route in a provider
// and threading a setter down; useSyncExternalStore gives the same thing
// with no provider and no prop drilling, and keeps every subscriber in
// step automatically.
//
// Dark is the default, per Bree's decision on the dashboard plan. A first
// visit with nothing stored therefore lands on dark, and the stored value
// only ever exists because someone chose it.

import { useSyncExternalStore } from "react";

export type AdminTheme = "dark" | "light";

export const ADMIN_THEME_KEY = "cv-admin-theme";

/**
 * Anything that is not exactly "light" reads as dark — including null,
 * undefined, and whatever a stale or hand-edited localStorage value turns
 * out to be. Pure, so the fallback behaviour can be tested without a DOM.
 */
export function normalizeTheme(raw: string | null | undefined): AdminTheme {
  return raw === "light" ? "light" : "dark";
}

let current: AdminTheme = "dark";
let hydrated = false;
const listeners = new Set<() => void>();

function readTheme(): AdminTheme {
  // Read from storage once, lazily. Reading on every getSnapshot call
  // would hit localStorage on every render, and useSyncExternalStore
  // requires a snapshot that is referentially stable between changes.
  if (!hydrated) {
    try {
      current = normalizeTheme(localStorage.getItem(ADMIN_THEME_KEY));
    } catch {
      // Safari in private mode throws on localStorage access rather than
      // returning null. Falling back to the default is the whole handler.
      current = "dark";
    }
    hydrated = true;
  }
  return current;
}

export function setAdminTheme(next: AdminTheme): void {
  if (next === readTheme()) return;
  current = next;
  try {
    localStorage.setItem(ADMIN_THEME_KEY, next);
  } catch {
    // Still switch for this session even if the choice cannot be stored.
  }
  listeners.forEach((l) => l());
}

export function toggleAdminTheme(): void {
  setAdminTheme(readTheme() === "dark" ? "light" : "dark");
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test seam: forget the hydrated value so the next read hits storage again. */
export function resetAdminThemeStore(): void {
  hydrated = false;
  current = "dark";
  listeners.clear();
}

export function useAdminTheme(): AdminTheme {
  // The server snapshot is the default rather than a storage read: there
  // is no localStorage during SSR or in a test renderer without a DOM.
  return useSyncExternalStore(subscribe, readTheme, () => "dark" as AdminTheme);
}
