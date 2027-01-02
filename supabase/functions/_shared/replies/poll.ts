// One look at one account for new comments. No npm: specifiers.
import { handleComment, type Account, type Channel, type Comment, type Store } from "./handle.ts";

/** Comments can turn up in the list a little after they were written. */
const OVERLAP_MS = 15 * 60_000;

/** Where to start reading. Never before the account was switched on, or
 *  turning it on would answer everything already sitting there. */
export function pollSince(pollFrom: string | null, lastPolled: string | null, now: Date): Date {
  const from = pollFrom ? new Date(pollFrom).getTime() : now.getTime();
  const last = lastPolled ? new Date(lastPolled).getTime() - OVERLAP_MS : 0;
  return new Date(Math.max(from, last));
}

/**
 * Oldest first. Returns the error that stopped it, or null when it got through
 * everything. It stops at the first failure because the usual causes — quota
 * gone, permission withdrawn — would fail every comment after it too, and
 * those are better left unclaimed for the next run than marked failed.
 */
export async function answerAll(
  a: Account, comments: Comment[], store: Store, channel: Channel,
): Promise<string | null> {
  for (const c of [...comments].reverse()) {
    if (await handleComment(a, c, store, channel) === "failed") {
      return "The last reply didn't go through. Activity has the reason.";
    }
  }
  return null;
}
