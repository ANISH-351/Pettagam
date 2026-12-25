// Sets up a new company and its first owner login (spec §1: companies are created from the
// command line, there is no public sign-up).
//
//   npm run company:create
//
// Asks a few questions, then prints a temporary password. The owner logs in with their mobile
// number (or email) and is asked to choose their own password straight away.

import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { cleanGstin, isValidGstin } from "../src/lib/gstin";
import { normalizeIndianMobile } from "../src/lib/phone";
import { generateTempPassword, hashPassword } from "../src/server/auth/password-core";
import { createPrismaClient } from "../src/server/prisma-client";

try {
  process.loadEnvFile();
} catch {
  // no .env file: use the environment as it is
}

async function main() {
  const rl = createInterface({ input, output });
  const ask = async (question: string, check: (answer: string) => string | null): Promise<string> => {
    for (;;) {
      const answer = (await rl.question(question)).trim();
      const problem = check(answer);
      if (!problem) return answer;
      console.log(`  ${problem}`);
    }
  };

  const db = createPrismaClient();
  try {
    console.log("New company for Pettagam\n");
    const companyName = await ask("Company name: ", (a) => (a ? null : "Please type the company name."));
    const gstinAnswer = await ask("GSTIN (press Enter to skip): ", (a) =>
      !a || isValidGstin(cleanGstin(a)) ? null : "That GSTIN doesn't pass the check. Try again or press Enter.",
    );
    const gstin = gstinAnswer ? cleanGstin(gstinAnswer) : null;
    const ownerName = await ask("Owner's name: ", (a) => (a ? null : "Please type the owner's name."));
    const phoneAnswer = await ask("Owner's mobile number (they log in with it): ", (a) =>
      normalizeIndianMobile(a) ? null : "Enter a 10-digit Indian mobile number.",
    );
    const phone = normalizeIndianMobile(phoneAnswer)!;
    const languageAnswer = await ask("Screen language, en or ta [en]: ", (a) =>
      ["", "en", "ta"].includes(a.toLowerCase()) ? null : "Type en or ta.",
    );
    const language = languageAnswer.toLowerCase() === "ta" ? "TA" : "EN";

    if (await db.user.findUnique({ where: { phone }, select: { id: true } })) {
      console.error(`\n${phone} already has a login. Use another number.`);
      process.exitCode = 1;
      return;
    }

    const password = generateTempPassword();
    const passwordHash = await hashPassword(password);
    const company = await db.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: { name: companyName, gstin, stateCode: gstin ? gstin.slice(0, 2) : "33" },
      });
      const owner = await tx.user.create({
        data: {
          companyId: company.id,
          name: ownerName,
          phone,
          role: "OWNER",
          language,
          passwordHash,
          mustChangePassword: true,
        },
      });
      await tx.activityLog.create({
        data: {
          companyId: company.id,
          userId: null,
          entityType: "company",
          entityId: company.id,
          entityLabel: company.name,
          action: "create",
        },
      });
      await tx.activityLog.create({
        data: {
          companyId: company.id,
          userId: null,
          entityType: "user",
          entityId: owner.id,
          entityLabel: owner.name,
          action: "create",
          meta: { role: "OWNER" },
        },
      });
      return company;
    });

    const url = `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "")}/login`;
    console.log(`\nDone: ${company.name}`);
    console.log(`  Open:                ${url}`);
    console.log(`  Mobile:              ${phone.slice(3)}`);
    console.log(`  Temporary password:  ${password}`);
    console.log("\nThe owner will be asked to choose their own password at first login.");
  } finally {
    rl.close();
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
