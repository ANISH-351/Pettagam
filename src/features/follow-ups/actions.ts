"use server";

import { refresh } from "next/cache";
import { getTranslations } from "next-intl/server";
import { formatWithWeekday, todayIST } from "@/lib/dates";
import { readForm, type FormState } from "@/lib/forms";
import { can } from "@/lib/permissions";
import { diffFields, logActivity, type Changes } from "@/server/activity-log";
import { getActionContext, type AppContext } from "@/server/auth/current-user";
import { translatedFieldErrors } from "@/server/form-errors";
import { onceId, savedAlready } from "@/server/once";
import { findSubject, followUpStaff, getFollowUp, searchSubjects, type FollowUpPerson, type SubjectOption } from "./queries";
import {
  DONE_FIELDS,
  doneSchema,
  FOLLOW_UP_FIELDS,
  followUpSchema,
  NOT_NEEDED_FIELDS,
  notNeededSchema,
} from "./schemas";
import { parseSubject, subjectOf, type SubjectKind } from "./subject";

const errorState = (message: string, extra?: Pick<FormState, "fieldErrors" | "values">): FormState => ({
  status: "error",
  message,
  ...extra,
});

const dayText = async (date: Date) => formatWithWeekday(date, await getTranslations("common"));

/** The person picked in the form, if they are active and may open what it is about. */
async function pickPerson(db: AppContext["db"], id: string, kind: SubjectKind): Promise<FollowUpPerson | undefined> {
  return (await followUpStaff(db)).find((person) => person.id === id && (kind !== "enquiry" || person.enquiries));
}

// ── Whom it is about ──

export async function searchSubjectsAction(text: string): Promise<SubjectOption[]> {
  const ctx = await getActionContext("followUps.manage");
  return ctx ? searchSubjects(ctx.db, ctx.user, String(text)) : [];
}

// ── Add ──

export async function createFollowUpAction(
  _previous: FollowUpFormState,
  formData: FormData,
): Promise<FollowUpFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("followUps");
  const ctx = await getActionContext("followUps.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const raw = readForm(formData, FOLLOW_UP_FIELDS);
  const parsed = followUpSchema(todayIST()).safeParse(raw);
  const ref = parseSubject(raw.subject);
  const subject = ref && (await findSubject(db, user, ref));
  const person = subject ? await pickPerson(db, raw.assignedToId || user.id, subject.kind) : null;
  if (!parsed.success || !subject || !person) {
    return errorState(te("formHasErrors"), {
      fieldErrors: {
        ...(parsed.success ? {} : await translatedFieldErrors(parsed.error)),
        ...(subject ? {} : { subject: t("whoPick") }),
        ...(person === undefined ? { assignedToId: te("invalidChoice") } : {}),
      },
      values: raw,
    });
  }
  const { data } = parsed;

  const id = onceId(user, formData);
  if (id && (await db.followUp.findUnique({ where: { id }, select: { id: true } }))) return savedAlready(null);
  await db.$transaction(async (tx) => {
    const created = await tx.followUp.create({
      data: {
        ...data,
        id,
        companyId: user.companyId,
        ...subject.links,
        assignedToId: person.id,
        createdById: user.id,
      },
      select: { id: true },
    });
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "followUp",
      entityId: created.id,
      entityLabel: subject.name,
      action: "create",
      changes: person.id === user.id ? null : { assignedTo: [null, person.name] },
    });
  });

  refresh();
  const day = await dayText(data.dueDate);
  return {
    status: "success",
    message:
      person.id === user.id
        ? t("added", { name: subject.name, day })
        : t("addedFor", { name: subject.name, person: person.name, day }),
  };
}

// ── The follow-up an action is about ──

/** Only one the person may see, still open, and whose customer or enquiry isn't deleted. */
async function openTarget({ db, user }: AppContext, id: string) {
  const t = await getTranslations("followUps");
  const target = await getFollowUp(db, user, id);
  const subject = target && subjectOf(target);
  if (!target || !subject) return { problem: errorState(t("notFound")) };
  if (subject.deleted) return { problem: errorState(t(`hiddenBanner.${subject.kind}`, { name: subject.name })) };
  if (target.status !== "OPEN") {
    refresh(); // the screen then shows what the other person did
    return { problem: errorState(t("changedMeanwhile")) };
  }
  return { target, subject };
}

// ── Change ──

/** `gone`: given to someone else by a person who only sees their own, so its page isn't theirs any more. */
export type FollowUpFormState = FormState<{ gone: boolean }>;

export async function updateFollowUpAction(
  _previous: FollowUpFormState,
  formData: FormData,
): Promise<FollowUpFormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("followUps");
  const ctx = await getActionContext("followUps.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const { target, subject, problem } = await openTarget(ctx, String(formData.get("id") ?? ""));
  if (problem) return problem;

  const raw = readForm(formData, FOLLOW_UP_FIELDS);
  const parsed = followUpSchema(todayIST(), target.dueDate).safeParse(raw);
  // Someone whose login was turned off can stay on it, but can't be given another one.
  const samePerson = raw.assignedToId === (target.assignedToId ?? "");
  const person = samePerson ? target.assignedTo : await pickPerson(db, raw.assignedToId, subject.kind);
  if (!parsed.success || person === undefined) {
    return errorState(te("formHasErrors"), {
      fieldErrors: {
        ...(parsed.success ? {} : await translatedFieldErrors(parsed.error)),
        ...(person === undefined ? { assignedToId: te("invalidChoice") } : {}),
      },
      values: raw,
    });
  }
  const { data } = parsed;

  const changes: Changes = diffFields(target, data, ["note", "dueDate"]) ?? {};
  if (!samePerson) changes.assignedTo = [target.assignedTo?.name ?? null, person?.name ?? null];
  const gone = person?.id !== user.id && !can(user.role, "followUps.viewAll");
  if (Object.keys(changes).length > 0) {
    const saved = await db.$transaction(async (tx) => {
      // Still open and still with the same person? Otherwise someone else was faster.
      const { count } = await tx.followUp.updateMany({
        where: { id: target.id, status: "OPEN", assignedToId: target.assignedToId },
        data: { ...data, assignedToId: person?.id ?? null },
      });
      if (count === 0) return false;
      await logActivity(tx, {
        companyId: user.companyId,
        userId: user.id,
        entityType: "followUp",
        entityId: target.id,
        entityLabel: subject.name,
        action: "update",
        changes,
      });
      return true;
    });
    if (!saved || !gone) refresh(); // when it's gone, the form moves on to the list instead
    if (!saved) return errorState(t("changedMeanwhile"), { values: raw });
  }

  const tc = await getTranslations("common");
  return {
    status: "success",
    message: samePerson ? tc("saved") : t("gaveAway", { person: person?.name ?? "" }),
    data: { gone },
  };
}

// ── Done, with the next one ──

export async function finishFollowUpAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("followUps");
  const ctx = await getActionContext("followUps.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const { target, subject, problem } = await openTarget(ctx, String(formData.get("id") ?? ""));
  if (problem) return problem;

  const raw = readForm(formData, DONE_FIELDS);
  const planNext = raw.nextDate.trim() !== "";
  const parsed = doneSchema(todayIST(), planNext).safeParse(raw);
  const nextPerson = planNext ? await pickPerson(db, raw.nextAssignedToId || user.id, subject.kind) : null;
  if (!parsed.success || nextPerson === undefined) {
    return errorState(te("formHasErrors"), {
      fieldErrors: {
        ...(parsed.success ? {} : await translatedFieldErrors(parsed.error)),
        ...(nextPerson === undefined ? { nextAssignedToId: te("invalidChoice") } : {}),
      },
      values: raw,
    });
  }
  const { outcome, nextDate, nextNote } = parsed.data;

  const saved = await db.$transaction(async (tx) => {
    // The status in the filter: of two taps, only one finishes it and plans the next one.
    const { count } = await tx.followUp.updateMany({
      where: { id: target.id, status: "OPEN" },
      data: { status: "DONE", outcome, doneAt: new Date() },
    });
    if (count === 0) return false;
    const entry = {
      companyId: user.companyId,
      userId: user.id,
      entityType: "followUp" as const,
      entityLabel: subject.name,
    };
    await logActivity(tx, {
      ...entry,
      entityId: target.id,
      action: "status",
      changes: { status: ["OPEN", "DONE"], outcome: [null, outcome] },
    });
    if (nextDate && nextNote && nextPerson) {
      const next = await tx.followUp.create({
        data: {
          companyId: user.companyId,
          ...subject.links,
          note: nextNote,
          dueDate: nextDate,
          assignedToId: nextPerson.id,
          createdById: user.id,
        },
        select: { id: true },
      });
      await logActivity(tx, {
        ...entry,
        entityId: next.id,
        action: "create",
        changes: nextPerson.id === user.id ? null : { assignedTo: [null, nextPerson.name] },
      });
    }
    return true;
  });

  refresh();
  if (!saved) return errorState(t("changedMeanwhile"), { values: raw });
  return {
    status: "success",
    message: nextDate
      ? t("finishedNext", { name: subject.name, day: await dayText(nextDate) })
      : t("finished", { name: subject.name }),
  };
}

// ── Not needed ──

export async function closeFollowUpAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const te = await getTranslations("errors");
  const t = await getTranslations("followUps");
  const ctx = await getActionContext("followUps.manage");
  if (!ctx) return errorState(te("noPermission"));
  const { db, user } = ctx;

  const { target, subject, problem } = await openTarget(ctx, String(formData.get("id") ?? ""));
  if (problem) return problem;

  const raw = readForm(formData, NOT_NEEDED_FIELDS);
  const parsed = notNeededSchema.safeParse(raw);
  if (!parsed.success) {
    return errorState(te("formHasErrors"), { fieldErrors: await translatedFieldErrors(parsed.error), values: raw });
  }
  const { reason } = parsed.data;

  const saved = await db.$transaction(async (tx) => {
    const { count } = await tx.followUp.updateMany({
      where: { id: target.id, status: "OPEN" },
      data: { status: "CANCELLED", outcome: reason, doneAt: new Date() },
    });
    if (count === 0) return false;
    await logActivity(tx, {
      companyId: user.companyId,
      userId: user.id,
      entityType: "followUp",
      entityId: target.id,
      entityLabel: subject.name,
      action: "status",
      changes: { status: ["OPEN", "CANCELLED"], outcome: [null, reason] },
    });
    return true;
  });

  refresh();
  return saved
    ? { status: "success", message: t("closed", { name: subject.name }) }
    : errorState(t("changedMeanwhile"), { values: raw });
}

// ── Open again ──

/** Undoes Done or Not needed. A next follow-up that was planned with it stays. */
export async function reopenFollowUpAction(id: string): Promise<FormState> {
  const t = await getTranslations("followUps");
  const ctx = await getActionContext("followUps.manage");
  if (!ctx) return errorState((await getTranslations("errors"))("noPermission"));
  const { db, user } = ctx;

  const target = await getFollowUp(db, user, String(id));
  const subject = target && subjectOf(target);
  if (!target || !subject) return errorState(t("notFound"));
  if (subject.deleted) return errorState(t(`hiddenBanner.${subject.kind}`, { name: subject.name }));

  if (target.status !== "OPEN") {
    await db.$transaction(async (tx) => {
      const { count } = await tx.followUp.updateMany({
        where: { id: target.id, status: target.status },
        data: { status: "OPEN", outcome: null, doneAt: null },
      });
      if (count === 0) return; // someone else just opened it: the same result
      await logActivity(tx, {
        companyId: user.companyId,
        userId: user.id,
        entityType: "followUp",
        entityId: target.id,
        entityLabel: subject.name,
        action: "status",
        changes: diffFields(target, { status: "OPEN", outcome: null }, ["status", "outcome"]),
      });
    });
  }

  refresh();
  return { status: "success", message: t("reopened", { name: subject.name }) };
}
