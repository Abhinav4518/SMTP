// tests/syntaxValidator.test.js
const { validateSyntax } = require("../src/validators/syntaxValidator");

describe("validateSyntax", () => {
  // ── Valid formats ─────────────────────────────────────────────────────────
  describe("Valid email formats", () => {
    test("simple valid email", () => {
      expect(validateSyntax("user@example.com").valid).toBe(true);
    });

    test("email with subdomain", () => {
      expect(validateSyntax("user@mail.example.com").valid).toBe(true);
    });

    test("email with plus sign in local part", () => {
      expect(validateSyntax("user+tag@example.com").valid).toBe(true);
    });

    test("email with dots in local part", () => {
      expect(validateSyntax("first.last@example.com").valid).toBe(true);
    });

    test("email with numbers", () => {
      expect(validateSyntax("user123@example123.com").valid).toBe(true);
    });

    test("email with hyphen in domain", () => {
      expect(validateSyntax("user@my-domain.com").valid).toBe(true);
    });

    test("email with long TLD", () => {
      expect(validateSyntax("user@example.museum").valid).toBe(true);
    });
  });

  // ── Invalid formats ───────────────────────────────────────────────────────
  describe("Invalid email formats", () => {
    test("missing @ symbol", () => {
      const r = validateSyntax("userexample.com");
      expect(r.valid).toBe(false);
      expect(r.reason).toMatch(/@/);
    });

    test("multiple @ symbols", () => {
      const r = validateSyntax("user@@example.com");
      expect(r.valid).toBe(false);
      expect(r.reason).toMatch(/one '@'/);
    });

    test("three @ symbols", () => {
      const r = validateSyntax("a@b@c.com");
      expect(r.valid).toBe(false);
    });

    test("double dots in email", () => {
      const r = validateSyntax("user..name@example.com");
      expect(r.valid).toBe(false);
      expect(r.reason).toMatch(/consecutive/);
    });

    test("double dots in domain", () => {
      const r = validateSyntax("user@exam..ple.com");
      expect(r.valid).toBe(false);
    });

    test("missing domain", () => {
      const r = validateSyntax("user@");
      expect(r.valid).toBe(false);
    });

    test("missing local part", () => {
      const r = validateSyntax("@example.com");
      expect(r.valid).toBe(false);
    });

    test("domain without dot", () => {
      const r = validateSyntax("user@examplecom");
      expect(r.valid).toBe(false);
    });

    test("TLD too short (1 char)", () => {
      const r = validateSyntax("user@example.c");
      expect(r.valid).toBe(false);
    });

    test("local part starts with dot", () => {
      const r = validateSyntax(".user@example.com");
      expect(r.valid).toBe(false);
    });

    test("local part ends with dot", () => {
      const r = validateSyntax("user.@example.com");
      expect(r.valid).toBe(false);
    });

    test("domain with leading hyphen", () => {
      const r = validateSyntax("user@-example.com");
      expect(r.valid).toBe(false);
    });

    test("spaces in email", () => {
      const r = validateSyntax("user @example.com");
      expect(r.valid).toBe(false);
    });
  });

  // ── Edge cases ────────────────────────────────────────────────────────────
  describe("Edge cases", () => {
    test("empty string", () => {
      const r = validateSyntax("");
      expect(r.valid).toBe(false);
      expect(r.reason).toMatch(/empty/i);
    });

    test("null input", () => {
      const r = validateSyntax(null);
      expect(r.valid).toBe(false);
      expect(r.reason).toMatch(/null/i);
    });

    test("undefined input", () => {
      const r = validateSyntax(undefined);
      expect(r.valid).toBe(false);
      expect(r.reason).toMatch(/null|undefined/i);
    });

    test("very long email (> 254 chars) is rejected", () => {
      const long = "a".repeat(200) + "@example.com";
      const r = validateSyntax(long);
      expect(r.valid).toBe(false);
      // Either the overall 254-char limit or the local-part 64-char limit fires
      expect(r.reason).toMatch(/254|64/);
    });

    test("local part > 64 chars is rejected", () => {
      const local = "a".repeat(65);
      const r = validateSyntax(`${local}@example.com`);
      expect(r.valid).toBe(false);
      expect(r.reason).toMatch(/64/);
    });

    test("numeric value (not string) is rejected", () => {
      const r = validateSyntax(12345);
      expect(r.valid).toBe(false);
    });

    test("whitespace-only string is rejected", () => {
      const r = validateSyntax("   ");
      expect(r.valid).toBe(false);
    });
  });
});
