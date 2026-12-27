// Building a consent URL. Every part of this fails silently when wrong:
// a bad scope grants nothing, a mismatched redirect_uri errors AFTER the
// user has already approved, and a missing access_type on Zoho produces a
// connection that works for exactly one hour and then stops — which is
// the worst of the three, because it looks like success.

import { describe, it, expect } from "vitest";
import {
  consentUrl, isZohoRegion, newState, providerFromState, redirectUriFor,
  SCOPES, statusLabel, statusTone, ZOHO_REGIONS,
} from "@/lib/calendarConnections";

const base = { clientId: "abc.123", redirectUri: "https://x.test/admin/settings/calendar-callback", state: "zoho:deadbeef" };

describe("consentUrl — Zoho", () => {
  it("goes to the regional accounts host, not a fixed one", () => {
    // An EU account cannot authorise against accounts.zoho.com, and the
    // error it returns is "invalid client" — which sends you off checking
    // the client id instead of the region.
    expect(consentUrl("zoho_calendar", { ...base, region: "eu" })).toContain("https://accounts.zoho.eu/oauth/v2/auth");
    expect(consentUrl("zoho_calendar", { ...base, region: "in" })).toContain("accounts.zoho.in");
    expect(consentUrl("zoho_calendar", base)).toContain("accounts.zoho.com");
  });

  it("asks for offline access AND a fresh consent", () => {
    // access_type alone returns a refresh token on the first consent and
    // silently stops on every later one.
    const u = new URL(consentUrl("zoho_calendar", base));
    expect(u.searchParams.get("access_type")).toBe("offline");
    expect(u.searchParams.get("prompt")).toBe("consent");
  });

  it("sends scopes comma-separated, which is Zoho's own format", () => {
    const u = new URL(consentUrl("zoho_calendar", base));
    expect(u.searchParams.get("scope")).toBe("ZohoCalendar.calendar.READ,ZohoCalendar.event.READ");
  });

  it("carries the redirect URI and state through unchanged", () => {
    const u = new URL(consentUrl("zoho_calendar", base));
    expect(u.searchParams.get("redirect_uri")).toBe(base.redirectUri);
    expect(u.searchParams.get("state")).toBe(base.state);
    expect(u.searchParams.get("response_type")).toBe("code");
  });
});

describe("consentUrl — Microsoft", () => {
  it("uses the common endpoint, which personal accounts need", () => {
    expect(consentUrl("microsoft_calendar", base))
      .toContain("https://login.microsoftonline.com/common/oauth2/v2.0/authorize");
  });

  it("includes offline_access, or the connection dies in an hour", () => {
    const u = new URL(consentUrl("microsoft_calendar", base));
    expect(u.searchParams.get("scope")?.split(" ")).toContain("offline_access");
  });

  it("sends scopes space-separated", () => {
    const u = new URL(consentUrl("microsoft_calendar", base));
    expect(u.searchParams.get("scope")).toBe("offline_access Calendars.Read User.Read");
    expect(u.searchParams.get("response_mode")).toBe("query");
  });
});

describe("consentUrl — refusing to build a broken one", () => {
  it("throws rather than opening a consent page with no client", () => {
    // A Connect button that opens a broken provider page is harder to
    // diagnose than one that refuses.
    expect(() => consentUrl("zoho_calendar", { ...base, clientId: "" })).toThrow(/client ID/i);
    expect(() => consentUrl("zoho_calendar", { ...base, clientId: "   " })).toThrow(/client ID/i);
  });

  it("throws with no redirect URI or no state", () => {
    expect(() => consentUrl("microsoft_calendar", { ...base, redirectUri: "" })).toThrow();
    expect(() => consentUrl("microsoft_calendar", { ...base, state: "" })).toThrow();
  });
});

describe("scopes", () => {
  it("never asks for write access to a calendar", () => {
    // Nothing in the app creates or changes an event, so nothing should
    // be asking permission to.
    for (const list of Object.values(SCOPES)) {
      for (const s of list) {
        expect(s.toLowerCase()).not.toMatch(/write|readwrite|\.all\b/);
      }
    }
  });
});

describe("state", () => {
  it("carries the provider, because both calendars share one redirect URI", () => {
    expect(providerFromState(newState("zoho_calendar"))).toBe("zoho_calendar");
    expect(providerFromState(newState("microsoft_calendar"))).toBe("microsoft_calendar");
  });

  it("is random after the prefix", () => {
    expect(newState("zoho_calendar")).not.toBe(newState("zoho_calendar"));
    expect(newState("zoho_calendar").split(":")[1]).toHaveLength(36);
  });

  it("rejects a state that is not ours", () => {
    for (const s of [null, undefined, "", "google:abc", "abc", ":x"]) {
      expect(providerFromState(s)).toBeNull();
    }
  });
});

describe("redirectUriFor", () => {
  it("is the same path whatever the origin, with no double slash", () => {
    expect(redirectUriFor("https://x.test")).toBe("https://x.test/admin/settings/calendar-callback");
    expect(redirectUriFor("https://x.test/")).toBe("https://x.test/admin/settings/calendar-callback");
  });
});

describe("regions and status", () => {
  it("knows its own region keys and nothing else", () => {
    for (const k of Object.keys(ZOHO_REGIONS)) expect(isZohoRegion(k)).toBe(true);
    for (const k of ["us", "", null, undefined, "COM"]) expect(isZohoRegion(k)).toBe(false);
  });

  it("maps every status to a tone and a sentence", () => {
    for (const s of ["disconnected", "pending", "connected", "error"] as const) {
      expect(statusTone(s)).toMatch(/green|amber|red|gray/);
      expect(statusLabel(s).length).toBeGreaterThan(0);
    }
    expect(statusTone("connected")).toBe("green");
    expect(statusTone("error")).toBe("red");
  });
});
