import { z } from "zod";
import { err, oneOf, optionalEmail, optionalPhone, requiredText } from "@/lib/validation";

export const ROLES = ["OWNER", "SALES", "ACCOUNTS", "SUPERVISOR"] as const;
export const LANGUAGES = ["EN", "TA"] as const;

export const USER_FIELDS = ["name", "phone", "email", "role", "language"] as const;

export const userSchema = z
  .object({
    name: requiredText(100),
    phone: optionalPhone,
    email: optionalEmail,
    role: oneOf(ROLES),
    language: oneOf(LANGUAGES),
  })
  .superRefine((data, ctx) => {
    // People log in with a mobile number or an email, so one of them is needed.
    if (!data.phone && !data.email) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: err("phoneOrEmail") });
    }
  });

export type UserInput = z.output<typeof userSchema>;
