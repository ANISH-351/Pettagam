import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { OPEN_STATUSES } from "@/features/enquiries/status";
import { can } from "@/lib/permissions";
import { phoneDigits } from "@/lib/phone";
import type { ScopedDb } from "@/server/tenant";
import { MINE, type FollowUpListView, type FollowUpView } from "./list-url";
import { canBeGiven, FOLLOW_UP_ROLES, NOT_HIDDEN, visibleTo, type Viewer } from "./scope";
import type { SubjectKind, SubjectLinks, SubjectRef } from "./subject";

export const FOLLOW_UP_PAGE_SIZE = 20;

const customerSelect = {
  select: { id: true, name: true, city: true, phone: true, whatsappPhone: true, deletedAt: true },
} satisfies Prisma.CustomerDefaultArgs;

const listSelect = {
  id: true,
  note: true,
  dueDate: true,
  status: true,
  outcome: true,
  doneAt: true,
  createdAt: true,
  isAuto: true,
  assignedToId: true,
  assignedTo: { select: { id: true, name: true, isActive: true } },
  customer: customerSelect,
  enquiry: {
    select: { id: true, name: true, phone: true, requirement: true, deletedAt: true, customer: customerSelect },
  },
  quotation: { select: { id: true, number: true } },
} satisfies Prisma.FollowUpSelect;

export type FollowUpRow = Prisma.FollowUpGetPayload<{ select: typeof listSelect }>;

// ── The Follow-ups screen ──

function inView(view: FollowUpView, today: Date): Prisma.FollowUpWhereInput {
  switch (view) {
    case "today":
      return { status: "OPEN", dueDate: today };
    case "overdue":
      return { status: "OPEN", dueDate: { lt: today } };
    case "upcoming":
      return { status: "OPEN", dueDate: { gt: today } };
    case "done":
      return { status: { in: ["DONE", "CANCELLED"] } };
  }
}

/** Overdue: the oldest first. Upcoming: the nearest first. Done: the latest first. */
const ORDER: Record<"open" | "done", Prisma.FollowUpOrderByWithRelationInput[]> = {
  open: [{ dueDate: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  done: [{ doneAt: "desc" }, { id: "desc" }],
};

function matching(viewer: Viewer, { q, person }: Pick<FollowUpListView, "q" | "person">): Prisma.FollowUpWhereInput[] {
  const digits = q ? phoneDigits(q) : null;
  const customer: Prisma.CustomerWhereInput = {
    OR: [
      { name: { contains: q } },
      ...(digits ? [{ phone: { contains: digits } }, { whatsappPhone: { contains: digits } }] : []),
    ],
  };
  return [
    visibleTo(viewer),
    NOT_HIDDEN,
    // Staff only see their own anyway: this is the owner's choice.
    ...(person ? [{ assignedToId: person === MINE ? viewer.id : person }] : []),
    ...(q
      ? [
          {
            OR: [
              { note: { contains: q } },
              { quotation: { number: { contains: q } } },
              { customer },
              { enquiry: { OR: [{ name: { contains: q } }, ...(digits ? [{ phone: { contains: digits } }] : []), { customer }] } },
            ],
          },
        ]
      : []),
  ];
}

export type FollowUpCounts = Record<FollowUpView, number>;

export async function listFollowUps(
  db: ScopedDb,
  viewer: Viewer,
  view: FollowUpListView,
  today: Date,
): Promise<{ rows: FollowUpRow[]; counts: FollowUpCounts }> {
  const base = matching(viewer, view);
  const count = (key: FollowUpView) => db.followUp.count({ where: { AND: [...base, inView(key, today)] } });
  const [rows, today_, overdue, upcoming, done] = await Promise.all([
    db.followUp.findMany({
      where: { AND: [...base, inView(view.show, today)] },
      select: listSelect,
      orderBy: ORDER[view.show === "done" ? "done" : "open"],
      skip: (view.page - 1) * FOLLOW_UP_PAGE_SIZE,
      take: FOLLOW_UP_PAGE_SIZE,
    }),
    count("today"),
    count("overdue"),
    count("upcoming"),
    count("done"),
  ]);
  return { rows, counts: { today: today_, overdue, upcoming, done } };
}

/** For an empty Today: what comes next. */
export async function nextFollowUp(
  db: ScopedDb,
  viewer: Viewer,
  view: Pick<FollowUpListView, "person">,
  today: Date,
): Promise<FollowUpRow | null> {
  return db.followUp.findFirst({
    where: { AND: [...matching(viewer, { q: "", person: view.person }), inView("upcoming", today)] },
    select: listSelect,
    orderBy: ORDER.open,
  });
}

// ── For Home: whatever the person sees on the Follow-ups screen ──

const EVERYTHING = { q: "", person: "" };

export async function todayAndOverdue(db: ScopedDb, viewer: Viewer, today: Date): Promise<Pick<FollowUpCounts, "today" | "overdue">> {
  const count = (view: FollowUpView) => db.followUp.count({ where: { AND: [...matching(viewer, EVERYTHING), inView(view, today)] } });
  const [today_, overdue] = await Promise.all([count("today"), count("overdue")]);
  return { today: today_, overdue };
}

/** Overdue ones first, then today's. */
export async function dueFollowUps(db: ScopedDb, viewer: Viewer, today: Date, take: number): Promise<FollowUpRow[]> {
  return db.followUp.findMany({
    where: { AND: [...matching(viewer, EVERYTHING), { OR: [inView("overdue", today), inView("today", today)] }] },
    select: listSelect,
    orderBy: ORDER.open,
    take,
  });
}

/** The number on the menu: the person's own follow-ups due today or overdue. */
export async function dueCount(db: ScopedDb, viewer: Viewer, today: Date): Promise<number> {
  if (!can(viewer.role, "followUps.view")) return 0;
  return db.followUp.count({
    where: {
      AND: [visibleTo(viewer), NOT_HIDDEN, { assignedToId: viewer.id, status: "OPEN", dueDate: { lte: today } }],
    },
  });
}

// ── One follow-up ──

const detailSelect = { ...listSelect, createdBy: { select: { name: true } } } satisfies Prisma.FollowUpSelect;
export type FollowUpDetail = Prisma.FollowUpGetPayload<{ select: typeof detailSelect }>;

/** Null also for a colleague's follow-up: staff can't tell it from one that doesn't exist. */
export async function getFollowUp(db: ScopedDb, viewer: Viewer, id: string): Promise<FollowUpDetail | null> {
  return db.followUp.findFirst({ where: { AND: [visibleTo(viewer), { id }] }, select: detailSelect });
}

// ── On the page of a customer, an enquiry or a quotation ──

/** A colleague's open follow-up, as others may know of it: who and when, nothing else (Q1). */
export type ColleagueFollowUp = { name: string; dueDate: Date };

export async function subjectFollowUps(
  db: ScopedDb,
  viewer: Viewer,
  subject: SubjectRef,
): Promise<{ rows: FollowUpRow[]; colleagues: ColleagueFollowUp[] }> {
  const about = {
    // Also those of the quotations made from it.
    enquiry: { OR: [{ enquiryId: subject.id }, { quotation: { enquiryId: subject.id } }] },
    customer: { OR: [{ customerId: subject.id }, { enquiry: { customerId: subject.id, deletedAt: null } }] },
    quotation: { quotationId: subject.id },
  }[subject.kind] satisfies Prisma.FollowUpWhereInput;
  const [open, closed, others] = await Promise.all([
    db.followUp.findMany({
      where: { AND: [visibleTo(viewer), about, { status: "OPEN" }] },
      select: listSelect,
      orderBy: ORDER.open,
      take: 50,
    }),
    db.followUp.findMany({
      where: { AND: [visibleTo(viewer), about, { status: { not: "OPEN" } }] },
      select: listSelect,
      orderBy: ORDER.done,
      take: 50,
    }),
    can(viewer.role, "followUps.viewAll")
      ? []
      : db.followUp.findMany({
          where: { AND: [about, { status: "OPEN", assignedToId: { not: viewer.id } }] },
          select: { dueDate: true, assignedTo: { select: { name: true } } },
          orderBy: ORDER.open,
          take: 5,
        }),
  ]);
  return {
    rows: [...open, ...closed],
    colleagues: others.flatMap(({ assignedTo, dueDate }) => (assignedTo ? [{ name: assignedTo.name, dueDate }] : [])),
  };
}

// ── Who can do it ──

export type FollowUpPerson = {
  id: string;
  name: string;
  /** false: only customers' follow-ups, because their role can't open enquiries. */
  enquiries: boolean;
};

/** Active logins that may have follow-ups. */
export async function followUpStaff(db: ScopedDb): Promise<FollowUpPerson[]> {
  const people = await db.user.findMany({
    where: { isActive: true, role: { in: FOLLOW_UP_ROLES } },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });
  return people.map(({ id, name, role }) => ({ id, name, enquiries: canBeGiven(role, "enquiry") }));
}

/** For the owner's list: everyone who may have follow-ups, or still has open ones (a login turned off, another role). */
export async function peopleWithFollowUps(db: ScopedDb): Promise<{ id: string; name: string; isActive: boolean }[]> {
  return db.user.findMany({
    where: {
      OR: [{ isActive: true, role: { in: FOLLOW_UP_ROLES } }, { followUpsAssigned: { some: { status: "OPEN" } } }],
    },
    select: { id: true, name: true, isActive: true },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });
}

export async function openFollowUpsOf(db: ScopedDb, userId: string): Promise<number> {
  return db.followUp.count({ where: { AND: [NOT_HIDDEN, { assignedToId: userId, status: "OPEN" }] } });
}

// ── Whom it is about ──

export type SubjectOption = { kind: SubjectKind; id: string; name: string; detail: string | null };

const SEARCH_RESULTS = 6;

/** Customers and open enquiries by name or mobile, for the add form. */
export async function searchSubjects(db: ScopedDb, viewer: Viewer, text: string): Promise<SubjectOption[]> {
  const q = text.trim().slice(0, 100);
  if (q.length < 2) return [];
  const digits = phoneDigits(q);
  const [customers, enquiries] = await Promise.all([
    db.customer.findMany({
      where: {
        deletedAt: null,
        OR: [
          { name: { contains: q } },
          { contactPerson: { contains: q } },
          ...(digits ? [{ phone: { contains: digits } }, { whatsappPhone: { contains: digits } }] : []),
        ],
      },
      select: { id: true, name: true, city: true },
      orderBy: { name: "asc" },
      take: SEARCH_RESULTS,
    }),
    can(viewer.role, "enquiries.manage")
      ? db.enquiry.findMany({
          where: {
            deletedAt: null,
            status: { in: [...OPEN_STATUSES] },
            OR: [{ name: { contains: q } }, ...(digits ? [{ phone: { contains: digits } }] : [])],
          },
          select: { id: true, name: true, requirement: true },
          orderBy: { createdAt: "desc" },
          take: SEARCH_RESULTS,
        })
      : [],
  ]);
  return [
    ...customers.map(({ id, name, city }) => ({ kind: "customer" as const, id, name, detail: city })),
    ...enquiries.map(({ id, name, requirement }) => ({
      kind: "enquiry" as const,
      id,
      name,
      detail: requirement?.replace(/\s+/g, " ").slice(0, 80) ?? null,
    })),
  ];
}

/** What a new follow-up is about; null when it is gone, deleted, or not this person's to see. */
export async function findSubject(
  db: ScopedDb,
  viewer: Viewer,
  { kind, id }: SubjectRef,
): Promise<{ kind: SubjectKind; name: string; links: SubjectLinks } | null> {
  const links: SubjectLinks = { customerId: null, enquiryId: null, quotationId: null };
  if (kind === "quotation") {
    if (!can(viewer.role, "quotations.view")) return null;
    const found = await db.quotation.findUnique({
      where: { id, customer: { deletedAt: null } },
      select: { customer: { select: { id: true, name: true } } },
    });
    return found && { kind, name: found.customer.name, links: { ...links, customerId: found.customer.id, quotationId: id } };
  }
  if (kind === "enquiry") {
    if (!can(viewer.role, "enquiries.manage")) return null;
    const found = await db.enquiry.findUnique({ where: { id, deletedAt: null }, select: { name: true } });
    return found && { kind, name: found.name, links: { ...links, enquiryId: id } };
  }
  const found = await db.customer.findUnique({ where: { id, deletedAt: null }, select: { name: true } });
  return found && { kind, name: found.name, links: { ...links, customerId: id } };
}
