import "server-only";
import { prisma } from "./db";

// getDb() hands out a company-scoped client: a Prisma client extension that
//  - adds `companyId` to the filter of every read, update and delete, so another company's rows
//    can never be read or changed by mistake;
//  - checks the `companyId` of every create (TypeScript already makes it required) and blocks
//    writes that name another company;
//  - removes `companyId` from update data, so a row can't be moved to another company.
// Nested writes (`items: { create: [...] }`) must pass `companyId` themselves; the column is
// NOT NULL, so forgetting it fails loudly instead of leaking.
// Rule for later modules: load any id that comes from a form (customerId, itemId …) through
// getDb() before linking to it, so a forged id from another company is rejected.

const NOT_COMPANY_DATA = new Set(["LoginAttempt"]);

const FILTERED = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
  "update",
  "updateMany",
  "delete",
  "deleteMany",
]);

const COMPANY_READ_OPS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "update",
]);

type Args = Record<string, unknown> & {
  where?: Record<string, unknown>;
  data?: unknown;
  create?: Record<string, unknown>;
  update?: Record<string, unknown>;
};

function withCompany(data: unknown, companyId: string): Record<string, unknown> {
  const row = (data ?? {}) as Record<string, unknown>;
  if (row.companyId !== undefined && row.companyId !== companyId) {
    throw new Error("Blocked a write into another company's data.");
  }
  return { ...row, companyId };
}

function withoutCompany(data: unknown): unknown {
  if (!data || typeof data !== "object" || Array.isArray(data)) return data;
  const rest = { ...(data as Record<string, unknown>) };
  delete rest.companyId; // a row can never be moved to another company
  return rest;
}

export function createScopedClient(companyId: string) {
  return prisma.$extends({
    name: "company-scope",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const a = { ...((args ?? {}) as Args) };

          if (model === "Company") {
            // A company may only read and update its own row.
            if (!COMPANY_READ_OPS.has(operation)) {
              throw new Error(`Company.${operation} is not allowed through getDb().`);
            }
            a.where = { ...a.where, id: companyId };
            return query(a as typeof args);
          }

          if (NOT_COMPANY_DATA.has(model)) {
            throw new Error(`${model} is not company data; use the raw client in the auth code.`);
          }

          if (FILTERED.has(operation)) a.where = { ...a.where, companyId };

          switch (operation) {
            case "create":
              a.data = withCompany(a.data, companyId);
              break;
            case "createMany":
              a.data = Array.isArray(a.data)
                ? a.data.map((row) => withCompany(row, companyId))
                : withCompany(a.data, companyId);
              break;
            case "upsert":
              a.where = { ...a.where, companyId };
              a.create = withCompany(a.create, companyId);
              a.update = withoutCompany(a.update) as Record<string, unknown>;
              break;
            case "update":
            case "updateMany":
              a.data = withoutCompany(a.data);
              break;
          }

          return query(a as typeof args);
        },
      },
    },
  });
}

export type ScopedDb = ReturnType<typeof createScopedClient>;

/** The same client inside `db.$transaction(async (tx) => …)`. */
export type ScopedTx = Omit<ScopedDb, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;
