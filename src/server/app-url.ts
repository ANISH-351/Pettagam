import "server-only";

/** The address people open the app at, without a slash at the end (APP_URL in .env). */
export const appUrl = (): string => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
