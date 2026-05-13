// tests/verifyEmail.test.js
// Integration tests — DNS and SMTP calls are mocked so no real network I/O.

jest.mock("../src/utils/dnsLookup");
jest.mock("../src/utils/smtpChecker");

const { getMxRecords } = require("../src/utils/dnsLookup");
const { checkSmtp } = require("../src/utils/smtpChecker");
const { verifyEmail } = require("../src/verifyEmail");

// Default mock implementations
beforeEach(() => {
  getMxRecords.mockResolvedValue({ mxRecords: ["mx.example.com"], error: null });
  checkSmtp.mockResolvedValue({ result: "valid", subresult: "mailbox_exists", error: null });
});

afterEach(() => {
  jest.clearAllMocks();
});

describe("verifyEmail — result structure", () => {
  test("result object contains all required fields", async () => {
    const result = await verifyEmail("user@example.com");
    expect(result).toHaveProperty("email");
    expect(result).toHaveProperty("result");
    expect(result).toHaveProperty("resultcode");
    expect(result).toHaveProperty("subresult");
    expect(result).toHaveProperty("domain");
    expect(result).toHaveProperty("mxRecords");
    expect(result).toHaveProperty("didyoumean");
    expect(result).toHaveProperty("executiontime");
    expect(result).toHaveProperty("error");
    expect(result).toHaveProperty("timestamp");
  });

  test("timestamp is a valid ISO string", async () => {
    const result = await verifyEmail("user@example.com");
    expect(() => new Date(result.timestamp)).not.toThrow();
    expect(result.timestamp).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  });

  test("executiontime is a non-negative number", async () => {
    const result = await verifyEmail("user@example.com");
    expect(typeof result.executiontime).toBe("number");
    expect(result.executiontime).toBeGreaterThanOrEqual(0);
  });
});

describe("verifyEmail — result codes", () => {
  test("valid result has resultcode 1", async () => {
    const result = await verifyEmail("user@example.com");
    expect(result.result).toBe("valid");
    expect(result.resultcode).toBe(1);
  });

  test("unknown result has resultcode 3", async () => {
    checkSmtp.mockResolvedValue({ result: "unknown", subresult: "greylisted", error: null });
    const result = await verifyEmail("user@example.com");
    expect(result.result).toBe("unknown");
    expect(result.resultcode).toBe(3);
  });

  test("invalid result has resultcode 6", async () => {
    const result = await verifyEmail("notanemail");
    expect(result.result).toBe("invalid");
    expect(result.resultcode).toBe(6);
  });
});

describe("verifyEmail — syntax errors", () => {
  test("empty string → invalid", async () => {
    const r = await verifyEmail("");
    expect(r.result).toBe("invalid");
  });

  test("null → invalid", async () => {
    const r = await verifyEmail(null);
    expect(r.result).toBe("invalid");
  });

  test("undefined → invalid", async () => {
    const r = await verifyEmail(undefined);
    expect(r.result).toBe("invalid");
  });

  test("missing @ → invalid", async () => {
    const r = await verifyEmail("userexample.com");
    expect(r.result).toBe("invalid");
  });

  test("multiple @ → invalid", async () => {
    const r = await verifyEmail("a@b@c.com");
    expect(r.result).toBe("invalid");
  });

  test("very long email → invalid", async () => {
    const r = await verifyEmail("a".repeat(200) + "@example.com");
    expect(r.result).toBe("invalid");
  });
});

describe("verifyEmail — typo detection", () => {
  test("gmial.com suggests gmail.com", async () => {
    const r = await verifyEmail("user@gmial.com");
    expect(r.result).toBe("invalid");
    expect(r.subresult).toBe("typo_detected");
    expect(r.didyoumean).toBe("user@gmail.com");
  });

  test("yahooo.com suggests yahoo.com", async () => {
    const r = await verifyEmail("user@yahooo.com");
    expect(r.result).toBe("invalid");
    expect(r.subresult).toBe("typo_detected");
    expect(r.didyoumean).toBe("user@yahoo.com");
  });

  test("hotmial.com suggests hotmail.com", async () => {
    const r = await verifyEmail("user@hotmial.com");
    expect(r.subresult).toBe("typo_detected");
    expect(r.didyoumean).toBe("user@hotmail.com");
  });

  test("outlok.com suggests outlook.com", async () => {
    const r = await verifyEmail("user@outlok.com");
    expect(r.subresult).toBe("typo_detected");
    expect(r.didyoumean).toBe("user@outlook.com");
  });

  test("valid domain has null didyoumean", async () => {
    const r = await verifyEmail("user@example.com");
    expect(r.didyoumean).toBeNull();
  });
});

describe("verifyEmail — DNS errors", () => {
  test("no MX records → invalid", async () => {
    getMxRecords.mockResolvedValue({ mxRecords: [], error: null });
    const r = await verifyEmail("user@nodomain.com");
    expect(r.result).toBe("invalid");
    expect(r.subresult).toBe("no_mx_records");
  });

  test("DNS error → invalid", async () => {
    getMxRecords.mockResolvedValue({ mxRecords: [], error: "Domain not found" });
    const r = await verifyEmail("user@nonexistent.com");
    expect(r.result).toBe("invalid");
    expect(r.subresult).toBe("no_mx_records");
    expect(r.error).toMatch(/not found/i);
  });
});

describe("verifyEmail — SMTP outcomes", () => {
  test("SMTP valid → result valid", async () => {
    checkSmtp.mockResolvedValue({ result: "valid", subresult: "mailbox_exists", error: null });
    const r = await verifyEmail("user@example.com");
    expect(r.result).toBe("valid");
    expect(r.subresult).toBe("mailbox_exists");
  });

  test("SMTP greylisted → result unknown", async () => {
    checkSmtp.mockResolvedValue({ result: "unknown", subresult: "greylisted", error: null });
    const r = await verifyEmail("user@example.com");
    expect(r.result).toBe("unknown");
    expect(r.subresult).toBe("greylisted");
  });

  test("SMTP connection timeout → result unknown", async () => {
    checkSmtp.mockResolvedValue({ result: "unknown", subresult: "connection_timeout", error: "Timed out" });
    const r = await verifyEmail("user@example.com");
    expect(r.result).toBe("unknown");
    expect(r.subresult).toBe("connection_timeout");
  });

  test("SMTP 550 → result invalid", async () => {
    checkSmtp.mockResolvedValue({ result: "invalid", subresult: "mailbox_does_not_exist", error: null });
    const r = await verifyEmail("ghost@example.com");
    expect(r.result).toBe("invalid");
    expect(r.subresult).toBe("mailbox_does_not_exist");
  });

  test("tries next MX host when first returns unknown", async () => {
    getMxRecords.mockResolvedValue({ mxRecords: ["mx1.example.com", "mx2.example.com"], error: null });
    checkSmtp
      .mockResolvedValueOnce({ result: "unknown", subresult: "connection_timeout", error: "Timed out" })
      .mockResolvedValueOnce({ result: "valid", subresult: "mailbox_exists", error: null });

    const r = await verifyEmail("user@example.com");
    expect(checkSmtp).toHaveBeenCalledTimes(2);
    expect(r.result).toBe("valid");
  });

  test("mxRecords are included in result", async () => {
    getMxRecords.mockResolvedValue({ mxRecords: ["mx1.example.com", "mx2.example.com"], error: null });
    const r = await verifyEmail("user@example.com");
    expect(r.mxRecords).toEqual(["mx1.example.com", "mx2.example.com"]);
  });
});
