// Shared by the feedback card, the support form and the "Your messages" list.

/** 1 to 5: the faces a parent taps for "How is First Payday working for your family?". */
export const RATING_FACES = ["😞", "😕", "😐", "🙂", "😍"] as const;

const DAY = 86_400_000;

/**
 * Whether to show the feedback card: the home is at least a week old, this parent
 * hasn't said "Not now" in the last 60 days, and hasn't sent feedback in the last 90.
 */
export function shouldAskForFeedback(input: {
  householdCreatedAt: string;
  dismissedAt: string | null;
  lastFeedbackAt: string | null;
  now?: Date;
}): boolean {
  const now = (input.now ?? new Date()).getTime();
  if (now - new Date(input.householdCreatedAt).getTime() < 7 * DAY) return false;
  if (input.dismissedAt && now - new Date(input.dismissedAt).getTime() < 60 * DAY) return false;
  if (input.lastFeedbackAt && now - new Date(input.lastFeedbackAt).getTime() < 90 * DAY) return false;
  return true;
}

/**
 * Messages written by the automated end-to-end tests, which run against production with
 * throwaway accounts on the reserved example.test domain. The owner's inbox hides them by default.
 */
export function isTestMessage(email: string | null | undefined): boolean {
  return /@example\.test$/i.test((email ?? "").trim());
}
