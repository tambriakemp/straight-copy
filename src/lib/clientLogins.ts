// The Logins tab's own rules, kept out of the component so they can be
// tested — because what they get wrong is a credential shown to the wrong
// person, or a password silently wiped, and neither looks wrong on screen.

export interface ClientLoginRow {
  id: string;
  label: string;
  url: string | null;
  username: string | null;
  note: string | null;
  has_password: boolean;
  sort_order?: number | null;
  /** Null when the agency holds this for the client as a whole. */
  client_project_id?: string | null;
}

/**
 * Which project a login belongs to, for the chip on the admin row.
 *
 * Null for a client-wide login, because "no project" is not a project
 * and a chip reading "General" on most rows is noise. A project id with
 * no matching name still gets a chip — the login was shared for
 * SOMETHING, and saying so is better than quietly filing it as the
 * agency's own.
 */
export function loginProjectLabel(
  row: Pick<ClientLoginRow, "client_project_id">,
  names: Map<string, string>,
): string | null {
  const id = row.client_project_id;
  if (!id) return null;
  return names.get(id) ?? "A project";
}

/** The dots the row shows in place of a password. */
/**
 * A project's logins, and the client's that are not on any project.
 *
 * The second group is not a nicety. Every login in this database today
 * has a null client_project_id, because until now logins only ever
 * existed at the client level — so a project tab that showed ONLY its own
 * would show nothing at all, and eighteen real credentials would become
 * unreachable the moment the client tab went away.
 *
 * Logins belonging to a SIBLING project are left out entirely. They are
 * someone else's, and listing them here would make the same credential
 * appear on three boards with no way to tell which one owns it.
 */
export function splitLoginsForProject<T extends { client_project_id?: string | null }>(
  logins: T[], projectId: string,
): { mine: T[]; unassigned: T[] } {
  const mine: T[] = [];
  const unassigned: T[] = [];
  for (const row of logins) {
    const on = row.client_project_id ?? null;
    if (on === projectId) mine.push(row);
    else if (on === null) unassigned.push(row);
  }
  return { mine, unassigned };
}

export const MASK = "••••••••••••";

/**
 * The second line of a login row: where you sign in and as whom.
 *
 * The host rather than the whole URL — a sign-in link is routinely 120
 * characters of query string, and the row has to fit a username after it.
 * Falls back to the raw text for anything that will not parse, because a
 * link someone typed by hand is still the link they meant.
 */
export function signInLabel(url: string | null | undefined): string | null {
  const raw = (url ?? "").trim();
  if (!raw) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return u.host + (u.pathname !== "/" ? u.pathname : "");
  } catch {
    return raw;
  }
}

/** "login.example.com · bree@cre8visions.com", skipping whichever is absent. */
export function subtitleFor(row: Pick<ClientLoginRow, "url" | "username">): string {
  return [signInLabel(row.url), (row.username ?? "").trim()].filter(Boolean).join(" · ");
}

/** The href for the row's sign-in link, or null when there is nothing to open. */
export function hrefFor(url: string | null | undefined): string | null {
  const raw = (url ?? "").trim();
  if (!raw) return null;
  // A link saved as "admin.example.com" is still meant to be clickable;
  // without a scheme the browser resolves it against /admin/clients/....
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

/**
 * What to send when an edit form is submitted.
 *
 * A blank password field on an EDIT means "leave the stored one alone" —
 * the form never shows the current password, so treating blank as "clear
 * it" would wipe a credential every time someone fixed a typo in the
 * label. On a NEW login a blank password is simply a login with no
 * password recorded yet, which is allowed.
 */
export function passwordToSend(password: string, isEdit: boolean): string {
  const v = password;
  if (isEdit && v.trim() === "") return "";
  return v;
}

/**
 * The body of the "Send all to client" message.
 *
 * Deliberately without the passwords. Email is stored forever, forwarded,
 * and synced to half a dozen devices; sending a client's whole credential
 * set through it is the kind of thing that is fine until the once it is
 * not. The links and usernames are the useful half, and the note says
 * plainly that the passwords are coming another way.
 */
export function shareBody(clientName: string, rows: ClientLoginRow[]): string {
  const lines = rows.map((r) => {
    const parts = [`• ${r.label}`];
    if (r.url) parts.push(`  Sign in: ${hrefFor(r.url)}`);
    if (r.username) parts.push(`  Username: ${r.username}`);
    return parts.join("\n");
  });
  return [
    `Hi ${clientName},`,
    "",
    "Here are the accounts we have set up for you:",
    "",
    ...lines,
    "",
    "Passwords are not in this email — I'll send those separately.",
  ].join("\n");
}
