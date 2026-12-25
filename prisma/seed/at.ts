const HOUR = 60 * 60 * 1000;

/** A moment some days ago; `step` puts things of the same day one after the other, six minutes apart. */
export const at = (daysAgo: number, step = 0): Date =>
  // What happened today was made a moment ago.
  new Date(Date.now() - daysAgo * 24 * HOUR - (daysAgo === 0 ? 0 : ((9 - step) * HOUR) / 60));
