import { describe, expect, it } from "vitest";
import { clientSettings } from "./mariadb";

describe("the settings file for MariaDB's programs", () => {
  it("has the login from DATABASE_URL", () => {
    expect(clientSettings("mysql://pettagam:abc123@localhost:3306/pettagam")).toBe(
      '[client]\nhost="localhost"\nport=3306\nprotocol=tcp\nuser="pettagam"\npassword="abc123"\n',
    );
  });
  it("keeps every character of a password", () => {
    const password = 'a"b\\c#d;e\'f@g/h ந';
    const settings = clientSettings(`mysql://pettagam:${encodeURIComponent(password)}@localhost:3306/pettagam`);
    expect(settings).toContain(`password="a\\"b\\\\c#d;e'f@g/h ந"`);
  });
});
