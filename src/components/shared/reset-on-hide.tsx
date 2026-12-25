"use client";

import { Fragment, useLayoutEffect, useState } from "react";

/**
 * Next keeps recently visited pages alive (hidden) and shows them again as they were left.
 * Wrap what must start fresh instead, such as a temporary password on screen: it is re-created
 * the moment its page is hidden.
 */
export function ResetOnHide({ children }: { children: React.ReactNode }) {
  const [round, setRound] = useState(0);
  useLayoutEffect(() => () => setRound((n) => n + 1), []);
  return <Fragment key={round}>{children}</Fragment>;
}
