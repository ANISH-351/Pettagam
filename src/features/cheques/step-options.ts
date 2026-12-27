import { toISODate } from "@/lib/dates";
import type { StepOption } from "./components/step-buttons";
import { nextSteps, stepDays } from "./steps";

type Cheque = Parameters<typeof stepDays>[1];

/** The steps a cheque can take today, for the buttons. */
export const stepOptions = (cheque: Cheque, today: Date): StepOption[] =>
  nextSteps(cheque.status).flatMap((step) => {
    const { from, to } = stepDays(step, cheque, today);
    return from > to ? [] : [{ step, from: toISODate(from), to: toISODate(to) }];
  });
