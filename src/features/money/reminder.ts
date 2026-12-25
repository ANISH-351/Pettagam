// What a reminder says: shared by the server and the panel (plans/09-payments.md, Q2 and defaults 15 to 19).

/** Why a reminder wasn't sent; the texts are in messages `money.problems`. */
export const REMIND_PROBLEMS = [
  "notFound",
  "noPermission",
  "customerDeleted",
  "nothingOpen",
  "changedMeanwhile",
  "noMobile",
  "noMessage",
] as const;
export type RemindProblem = (typeof REMIND_PROBLEMS)[number];

/** Where a reminder was started: Back, and a problem, lead there again. */
export const REMIND_FROM = ["money", "customer", "invoice"] as const;
export type RemindFrom = (typeof REMIND_FROM)[number];
