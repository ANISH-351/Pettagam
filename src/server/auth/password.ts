import "server-only";
import bcrypt from "bcryptjs";

export { generateTempPassword, hashPassword } from "./password-core";

// A real bcrypt hash of a random string: comparing against it when the login id doesn't exist
// takes as long as a real check, so response times don't reveal which logins exist.
const DUMMY_HASH = "$2b$12$q1pKPwjaOFtWpfHOOBhWuOnq8UnJ1avlN2UbtujYW9WjA5Hq7bLku";

export async function verifyPassword(password: string, hash: string | null | undefined) {
  return bcrypt.compare(password, hash ?? DUMMY_HASH);
}
