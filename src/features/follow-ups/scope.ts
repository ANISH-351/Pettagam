import type { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/generated/prisma/enums";
import { can, PERMISSIONS } from "@/lib/permissions";
import type { SubjectKind } from "./subject";

// Whose follow-ups a person may see, and who can be given one (plans/05-follow-ups.md, Q1, Q2 and
// default 16). Every query and every action goes through visibleTo().

export type Viewer = { id: string; role: Role };

/**
 * The owner sees everyone's, the others only their own. Accounts can't open enquiries, so a
 * follow-up on one stays out of their sight, even if it is theirs (say, their role was changed).
 */
export function visibleTo(viewer: Viewer): Prisma.FollowUpWhereInput {
  return {
    ...(can(viewer.role, "followUps.viewAll") ? {} : { assignedToId: viewer.id }),
    ...(can(viewer.role, "enquiries.manage") ? {} : { enquiryId: null }),
  };
}

/** Leaves out the follow-ups of a deleted customer or enquiry; they come back when it is restored. */
export const NOT_HIDDEN = {
  OR: [{ enquiry: { deletedAt: null } }, { enquiryId: null, customer: { deletedAt: null } }],
} satisfies Prisma.FollowUpWhereInput;

/** An enquiry's follow-up can only go to someone who can open the enquiry. */
export function canBeGiven(role: Role, kind: SubjectKind): boolean {
  return can(role, "followUps.manage") && (kind !== "enquiry" || can(role, "enquiries.manage"));
}

export const FOLLOW_UP_ROLES: Role[] = [...PERMISSIONS["followUps.manage"]];
