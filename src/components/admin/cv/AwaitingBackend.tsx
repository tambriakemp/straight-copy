import { ReactNode } from "react";

/**
 * A page that is built but has nothing to read yet.
 *
 * Three of these shipped at once — Meetings, Knowledge and Studio — and
 * they have the same problem: the design is settled and the layout is
 * real, but no table behind them exists. The honest thing to put in that
 * space is what it will show and what has to happen first, NOT invented
 * rows. Demo data in a shipped page is worse than an empty one: it looks
 * like the feature works, and the day it goes live nobody can tell which
 * numbers are real.
 *
 * So this says, in order: what the page does, what it needs, and who has
 * to do it. The steps are the actual blocking work, not a progress bar.
 */
export default function AwaitingBackend({
  what, steps, note,
}: {
  /** One sentence: what this page shows once it has data. */
  what: string;
  /** What has to exist first, in the order it has to happen. */
  steps: Array<{ title: string; detail: string; mine: boolean; done?: boolean }>;
  note?: ReactNode;
}) {
  return (
    <section className="cv-card cv-await">
      <p className="cv-await__what">{what}</p>

      <ol className="cv-await__steps">
        {steps.map((s, i) => (
          <li key={s.title}>
            <span className="cv-await__n">{i + 1}</span>
            <span className="cv-await__b">
              <span className="cv-await__t">
                {s.title}
                <span
                  className={`cv-chip cv-chip--${s.done ? "green" : s.mine ? "blue" : "amber"} cv-await__who`}
                >
                  {s.done ? "Done" : s.mine ? "Build work" : "Needs you"}
                </span>
              </span>
              <span className="cv-await__d">{s.detail}</span>
            </span>
          </li>
        ))}
      </ol>

      {note && <p className="cv-await__note">{note}</p>}
    </section>
  );
}
