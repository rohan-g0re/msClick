// Date helpers for commitment due dates.
//
// Backend serializes `due_date` as a date-only ISO string ("YYYY-MM-DD").
// `new Date("2026-06-05")` parses that as UTC midnight, which then renders as
// the *previous* calendar day in any negative-offset timezone (e.g. EDT) —
// the off-by-one that made "due today" show as yesterday + "Overdue". Building
// the Date from explicit parts keeps it in local time.

/** Parse a date-only ISO string ("YYYY-MM-DD") as a LOCAL calendar date. */
export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Local midnight today, for date-only comparisons. */
function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export type DueState = "overdue" | "today" | "future";

/** Classify a due date relative to today (date-only, local). */
export function dueState(iso: string): DueState {
  const due = parseLocalDate(iso);
  const today = startOfToday();
  if (due < today) return "overdue";
  if (due.getTime() === today.getTime()) return "today";
  return "future";
}

/** Render a due date in the user's locale (no timezone shift). */
export function formatDueDate(iso: string): string {
  return parseLocalDate(iso).toLocaleDateString();
}
