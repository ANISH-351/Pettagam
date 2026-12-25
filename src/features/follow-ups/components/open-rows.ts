import type { FollowUpRow } from "../queries";
import { subjectOf } from "../subject";
import type { OpenFollowUp } from "./done-panel";

/** What the "What happened?" panel needs to know about the open follow-ups on a screen. */
export function openRows(rows: FollowUpRow[]): OpenFollowUp[] {
  return rows.flatMap((row) => {
    const subject = subjectOf(row);
    return row.status === "OPEN" && subject && !subject.deleted
      ? [{ id: row.id, name: subject.name, note: row.note, kind: subject.kind, assignedToId: row.assignedToId }]
      : [];
  });
}
