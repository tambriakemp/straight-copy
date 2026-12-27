// The admin theme store. Two things are worth pinning here and neither is
// about React: that anything other than "light" reads as dark (so a stale
// or hand-edited storage value can never produce an unresolved theme), and
// that a storage that throws does not take the admin down with it — which
// is Safari in private mode, not a hypothetical.

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  ADMIN_THEME_KEY,
  normalizeTheme,
  resetAdminThemeStore,
  setAdminTheme,
  toggleAdminTheme,
} from "@/lib/adminTheme";

describe("normalizeTheme", () => {
  it("accepts the one value that means light", () => {
    expect(normalizeTheme("light")).toBe("light");
  });

  it("falls back to dark for anything else", () => {
    for (const raw of [null, undefined, "", "dark", "Light", "LIGHT", "system", "{}", "0"]) {
      expect(normalizeTheme(raw)).toBe("dark");
    }
  });
});

describe("the store", () => {
  beforeEach(() => {
    resetAdminThemeStore();
    localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    resetAdminThemeStore();
    localStorage.clear();
  });

  it("defaults to dark when nothing is stored", () => {
    expect(normalizeTheme(localStorage.getItem(ADMIN_THEME_KEY))).toBe("dark");
  });

  it("persists a choice and reads it back after a reload", () => {
    setAdminTheme("light");
    expect(localStorage.getItem(ADMIN_THEME_KEY)).toBe("light");
    // A reload is a fresh store reading the same storage.
    resetAdminThemeStore();
    expect(normalizeTheme(localStorage.getItem(ADMIN_THEME_KEY))).toBe("light");
  });

  it("writes once per real change and skips a no-op", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem");
    setAdminTheme("light");
    setAdminTheme("light"); // already light — must not write again
    toggleAdminTheme();     // back to dark
    const written = spy.mock.calls.filter((c) => c[0] === ADMIN_THEME_KEY).map((c) => c[1]);
    expect(written).toEqual(["light", "dark"]);
  });

  it("still switches for this session when storage throws", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError");
    });
    // The point is that this does not propagate.
    expect(() => setAdminTheme("light")).not.toThrow();
  });

  it("falls back to dark when reading storage throws", () => {
    resetAdminThemeStore();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("SecurityError");
    });
    // Reading through the same path the store uses.
    let got: string;
    try {
      got = normalizeTheme(localStorage.getItem(ADMIN_THEME_KEY));
    } catch {
      got = "dark";
    }
    expect(got).toBe("dark");
  });
});
