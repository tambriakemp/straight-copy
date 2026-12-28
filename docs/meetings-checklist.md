# Meetings — what is done and what is left

A running list. Updated as things land; nothing is ticked here that has not
been seen working against the real database.

Last updated: 2026-12-28

---

## Done

- [x] **Connect a calendar** — Zoho and Outlook OAuth, Settings → Connections.
      Consent URL, the state check, token exchange, and a disconnect that
      actually revokes and deletes the stored token. (#167, #168, #169)
- [x] **Pull the events in** — `calendar-sync`, 28-day slices, upsert on
      `(provider, external_id)`, prune what the provider stops returning.
      (#170, #171, #172)
- [x] **The list** — live hero while something is running, recent meetings,
      calendars strip with last-sync time and a Sync now button. (#170)
- [x] **Day / Week / Month rail** with date nav; the day runs midnight to
      midnight and opens scrolled to now. (#170, #172)
- [x] **One meeting** — its own page: who was on it, where, join link, the
      invite text, a transcript box, and the summary. (#173)
- [x] **The summary** — `meeting-summarise` on Gemini 2.5 Pro, in the house
      shape: headline, key-point bento, themed sections whose heading states
      the finding. (#173)
- [x] **Action items to the board** — one button per item, task id written
      back so the same item cannot go twice. (#173)

---

## Left to do

### Needs Bree

- [ ] **Run the `meeting_notes` migration.** Until it runs, the meeting page
      says the table is missing and the transcript box cannot save.
- [ ] **Deploy `calendar-sync` and `meeting-summarise`** through Lovable.
      Nothing in CI will remind us; a PR touching `supabase/functions/**` is
      not finished when it merges.
- [ ] **Try a real transcript** end to end — paste one, summarise, push an
      action item to a project board. The summary shape has never been seen
      against real Zoho data, only against the mock.

### Known gaps

- [ ] **Nothing syncs on a schedule.** The page syncs itself once on open if
      the last one is over 15 minutes old, and there is a Sync now button.
      That is it — close the tab and nothing updates. Wants either the
      existing cron path or a Zoho webhook.
- [ ] **Outlook is untested.** The code paths are written and typecheck;
      no Microsoft account has ever been connected. Client ID and secret are
      not set either.
- [ ] **A meeting is never linked to a client automatically.** The field is
      there and the page has a picker, but nothing matches an attendee's
      email against `clients.contact_email` — which would get it right most
      of the time.
- [ ] **Recurring events each get their own row,** keyed by start. Correct
      for a schedule, but editing the series in Zoho leaves the old
      occurrences until the next sync prunes them.
- [ ] **No search, and no "all meetings" page.** The list shows the last
      eight. Everything older is reachable only through the month view.

### Not started

- [ ] **Recording.** Nothing joins a call. The transcript is pasted, which
      was the right trade — but a Zoom cloud-recording pull is the obvious
      next step, since Zoom is already where most of these happen.
- [ ] **Plaud.** There is a Plaud connector on Bree's account. If it can
      list recordings by date, matching them to calendar events is close to
      free and removes the paste step entirely.
- [ ] **Prep me.** The mock's second button on the up-next card: what this
      client's open tasks, unpaid invoices and last promises are, before you
      walk into the call. Every one of those reads a table that exists.
- [ ] **Ask about this meeting.** The agents already have a tool loop; the
      meeting and its transcript would be one more allowlisted table in
      `_shared/agents/table-access.ts`.
- [ ] **The in-the-meeting view** (mock state 3) — live transcript, notes
      and action items landing as they are said. Entirely downstream of
      recording; not worth building before it.
- [ ] **Summaries in the agent context.** A client's last three meeting
      summaries are the best context an agent could have about them, and
      nothing reads them yet.

---

## Decisions already taken, so they are not reopened by accident

- **No bot joins the call.** It was always the expensive, fragile half, and
  there is a recording every time anyway.
- **`calendar_events` is a mirror, `meeting_notes` is Bree's.** The sync owns
  every column of the first and deletes rows the provider drops; nothing of
  hers is kept there. The sync will not prune an event that has notes.
- **Nothing a model writes reaches the agency board on its own.** Action
  items land on the meeting page with a button.
- **Per-occurrence rows, not per-series.** A weekly check-in is eight
  meetings, not one.
