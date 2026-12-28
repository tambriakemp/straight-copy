// The Logins tab's rules. What they get wrong is a credential shown to the
// wrong person or a password silently wiped, and neither of those looks
// wrong on screen.
import { describe, it, expect } from "vitest";
import {
  signInLabel, subtitleFor, hrefFor, passwordToSend, shareBody, MASK, loginProjectLabel,
  type ClientLoginRow, splitLoginsForProject,} from "@/lib/clientLogins";

function row(over: Partial<ClientLoginRow> = {}): ClientLoginRow {
  return { id: "1", label: "Admin portal", url: null, username: null, note: null, has_password: true, ...over };
}

describe("signInLabel", () => {
  it("shows the host, not 120 characters of query string", () => {
    expect(signInLabel("https://login.example.com/?redirect=%2Fdash&t=abc")).toBe("login.example.com");
  });

  it("keeps a meaningful path", () => {
    expect(signInLabel("https://example.com/wp-admin")).toBe("example.com/wp-admin");
  });

  it("assumes https for a link typed without one", () => {
    expect(signInLabel("admin.example.com")).toBe("admin.example.com");
  });

  it("prints unparseable text as typed rather than dropping it", () => {
    // A link someone typed by hand is still the link they meant.
    expect(signInLabel("ask Gwyn for the link")).toBe("ask Gwyn for the link");
  });

  it("says nothing when there is no link", () => {
    expect(signInLabel(null)).toBeNull();
    expect(signInLabel("   ")).toBeNull();
  });
});

describe("subtitleFor", () => {
  it("joins the link and the username", () => {
    expect(subtitleFor({ url: "https://admin.example.com", username: "bree" }))
      .toBe("admin.example.com · bree");
  });

  it("skips whichever is missing instead of leaving a dangling dot", () => {
    expect(subtitleFor({ url: null, username: "bree" })).toBe("bree");
    expect(subtitleFor({ url: "https://a.com", username: null })).toBe("a.com");
    expect(subtitleFor({ url: null, username: null })).toBe("");
  });
});

describe("hrefFor", () => {
  it("adds a scheme so the link does not resolve against /admin", () => {
    expect(hrefFor("admin.example.com")).toBe("https://admin.example.com");
  });

  it("leaves a real URL alone", () => {
    expect(hrefFor("http://localhost:3000/login")).toBe("http://localhost:3000/login");
  });

  it("gives nothing to link to when there is no link", () => {
    expect(hrefFor(null)).toBeNull();
    expect(hrefFor(" ")).toBeNull();
  });
});

describe("passwordToSend", () => {
  it("sends blank on an edit, which the server reads as leave it alone", () => {
    // The form never shows the current password. Treating blank as "clear
    // it" wipes a credential every time someone fixes a typo in the label.
    expect(passwordToSend("", true)).toBe("");
    expect(passwordToSend("   ", true)).toBe("");
  });

  it("sends what was typed when something was typed", () => {
    expect(passwordToSend("hunter2", true)).toBe("hunter2");
    expect(passwordToSend("hunter2", false)).toBe("hunter2");
  });

  it("does not trim a password", () => {
    // A trailing space can be part of a password, and silently trimming it
    // produces a credential that does not work and looks right.
    expect(passwordToSend(" hunter2 ", false)).toBe(" hunter2 ");
  });
});

describe("shareBody", () => {
  const rows = [
    row({ id: "1", label: "Admin portal", url: "https://admin.example.com", username: "bree" }),
    row({ id: "2", label: "Patient portal", url: null, username: null }),
  ];

  it("never includes a password", () => {
    // Email is stored forever, forwarded and synced to every device. The
    // links and usernames are the useful half.
    const body = shareBody("Khadra", rows);
    expect(body).not.toContain(MASK);
    expect(body.toLowerCase()).not.toContain("hunter2");
    expect(body).toContain("Passwords are not in this email");
  });

  it("lists every login with whatever it has", () => {
    const body = shareBody("Khadra", rows);
    expect(body).toContain("Admin portal");
    expect(body).toContain("https://admin.example.com");
    expect(body).toContain("Username: bree");
    expect(body).toContain("Patient portal");
  });

  it("greets the client by name", () => {
    expect(shareBody("Khadra", rows).startsWith("Hi Khadra,")).toBe(true);
  });
});

describe("loginProjectLabel", () => {
  const names = new Map([["p1", "Michigan Health Specialist"]]);

  it("names the project a client shared the login for", () => {
    expect(loginProjectLabel({ client_project_id: "p1" }, names)).toBe("Michigan Health Specialist");
  });

  it("says nothing for a login the agency holds for the client as a whole", () => {
    // A chip reading "General" on most rows is noise, and the absence of
    // one is already the answer.
    expect(loginProjectLabel({ client_project_id: null }, names)).toBeNull();
    expect(loginProjectLabel({}, names)).toBeNull();
  });

  it("still marks a login whose project it cannot name", () => {
    // It was shared for SOMETHING. Filing it silently as the agency's own
    // is the one reading that is definitely wrong.
    expect(loginProjectLabel({ client_project_id: "gone" }, names)).toBe("A project");
  });
});

describe("splitLoginsForProject", () => {
  const row = (id: string, p: string | null) => ({ id, client_project_id: p });

  it("keeps this project's and the client's unassigned ones", () => {
    // Not a nicety: every login in the database today has a null
    // client_project_id, so a project tab showing only its own would
    // show nothing and strand eighteen real credentials.
    const out = splitLoginsForProject(
      [row("a", "p1"), row("b", null), row("c", "p1")], "p1");
    expect(out.mine.map((r) => r.id)).toEqual(["a", "c"]);
    expect(out.unassigned.map((r) => r.id)).toEqual(["b"]);
  });

  it("leaves a sibling project's out entirely", () => {
    // Listing them would put the same credential on three boards with no
    // way to tell which one owns it.
    const out = splitLoginsForProject([row("a", "p2"), row("b", null)], "p1");
    expect(out.mine).toEqual([]);
    expect(out.unassigned.map((r) => r.id)).toEqual(["b"]);
  });

  it("treats a missing field as unassigned", () => {
    // A row that predates the column at all, which is every row today.
    const out = splitLoginsForProject<{ id: string; client_project_id?: string | null }>(
      [{ id: "a" }], "p1");
    expect(out.unassigned.map((r) => r.id)).toEqual(["a"]);
  });

  it("is two empty lists for nothing", () => {
    expect(splitLoginsForProject([], "p1")).toEqual({ mine: [], unassigned: [] });
  });
});
