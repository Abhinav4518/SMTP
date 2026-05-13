// tests/smtpChecker.test.js
const net = require("net");
const EventEmitter = require("events");

// ── Mock net.createConnection ──────────────────────────────────────────────
// We intercept net.createConnection so no real network calls are made.
jest.mock("net");

const { checkSmtp } = require("../src/utils/smtpChecker");

/**
 * Creates a fake socket that emits a scripted sequence of SMTP responses.
 *
 * @param {string[]} serverLines - SMTP lines the "server" sends (in order).
 *        Each write() call from the client triggers the next server line.
 * @param {object} opts - { errorCode, timeout }
 */
function createMockSocket(serverLines, opts = {}) {
  const socket = new EventEmitter();
  let lineIndex = 0;

  socket.setTimeout = jest.fn((ms) => {
    if (opts.timeout) {
      process.nextTick(() => socket.emit("timeout"));
    }
  });

  socket.write = jest.fn((data) => {
    if (opts.errorOnWrite) {
      process.nextTick(() =>
        socket.emit("error", Object.assign(new Error("Write error"), { code: opts.errorOnWrite }))
      );
      return;
    }
    // Each write triggers the next server response line
    if (lineIndex < serverLines.length) {
      const line = serverLines[lineIndex++];
      process.nextTick(() => socket.emit("data", Buffer.from(line + "\r\n")));
    }
  });

  socket.destroy = jest.fn(() => {
    process.nextTick(() => socket.emit("close"));
  });

  return socket;
}

beforeEach(() => {
  net.createConnection.mockReset();
});

describe("checkSmtp", () => {
  // ── Happy path ─────────────────────────────────────────────────────────
  test("returns valid when RCPT TO responds 250", async () => {
    net.createConnection.mockImplementation(() => {
      const socket = new EventEmitter();
      socket.setTimeout = jest.fn();
      socket.destroy = jest.fn();

      let stage = 0;
      socket.write = jest.fn(() => {
        const responses = [
          "250 Hello\r\n",          // EHLO
          "250 OK\r\n",             // MAIL FROM
          "250 OK\r\n",             // RCPT TO → valid!
        ];
        if (stage < responses.length) {
          const r = responses[stage++];
          process.nextTick(() => socket.emit("data", Buffer.from(r)));
        }
      });

      process.nextTick(() => socket.emit("data", Buffer.from("220 ready\r\n")));
      return socket;
    });

    const result = await checkSmtp("mail.example.com", "user@example.com");
    expect(result.result).toBe("valid");
    expect(result.subresult).toBe("mailbox_exists");
    expect(result.error).toBeNull();
  });

  // ── 550 → invalid ──────────────────────────────────────────────────────
  test("returns invalid when RCPT TO responds 550", async () => {
    net.createConnection.mockImplementation(() => {
      const socket = new EventEmitter();
      socket.setTimeout = jest.fn();
      socket.destroy = jest.fn();

      let stage = 0;
      socket.write = jest.fn(() => {
        const responses = [
          "250 Hello\r\n",          // EHLO
          "250 OK\r\n",             // MAIL FROM
          "550 No such user\r\n",   // RCPT TO → triggers invalid
        ];
        if (stage < responses.length) {
          const r = responses[stage++];
          process.nextTick(() => socket.emit("data", Buffer.from(r)));
        }
      });

      process.nextTick(() => socket.emit("data", Buffer.from("220 ready\r\n")));
      return socket;
    });

    const result = await checkSmtp("mail.example.com", "noone@example.com");
    expect(result.result).toBe("invalid");
    expect(result.subresult).toBe("mailbox_does_not_exist");
  });

  // ── 450 → unknown (greylisted) ─────────────────────────────────────────
  test("returns unknown when RCPT TO responds 450 (greylisted)", async () => {
    net.createConnection.mockImplementation(() => {
      const socket = new EventEmitter();
      socket.setTimeout = jest.fn();
      socket.destroy = jest.fn();

      let stage = 0;
      socket.write = jest.fn(() => {
        const responses = [
          "250 Hello\r\n",
          "250 OK\r\n",
          "450 Greylisted, try again later\r\n",
        ];
        if (stage < responses.length) {
          const r = responses[stage++];
          process.nextTick(() => socket.emit("data", Buffer.from(r)));
        }
      });

      process.nextTick(() => socket.emit("data", Buffer.from("220 ready\r\n")));
      return socket;
    });

    const result = await checkSmtp("mail.example.com", "user@example.com");
    expect(result.result).toBe("unknown");
    expect(result.subresult).toBe("greylisted");
  });

  // ── Connection timeout → unknown ───────────────────────────────────────
  test("returns unknown on connection timeout", async () => {
    net.createConnection.mockImplementation(() => {
      const socket = new EventEmitter();
      socket.write = jest.fn();
      socket.destroy = jest.fn();
      socket.setTimeout = jest.fn(() => {
        process.nextTick(() => socket.emit("timeout"));
      });
      return socket;
    });

    const result = await checkSmtp("slow.example.com", "user@example.com");
    expect(result.result).toBe("unknown");
    expect(result.subresult).toBe("connection_timeout");
  });

  // ── Connection refused ─────────────────────────────────────────────────
  test("returns unknown on connection refused", async () => {
    net.createConnection.mockImplementation(() => {
      const socket = new EventEmitter();
      socket.write = jest.fn();
      socket.destroy = jest.fn();
      socket.setTimeout = jest.fn();
      process.nextTick(() =>
        socket.emit("error", Object.assign(new Error("ECONNREFUSED"), { code: "ECONNREFUSED" }))
      );
      return socket;
    });

    const result = await checkSmtp("blocked.example.com", "user@example.com");
    expect(result.result).toBe("unknown");
    expect(result.subresult).toBe("connection_refused");
  });

  // ── Host not found ─────────────────────────────────────────────────────
  test("returns unknown on host not found error", async () => {
    net.createConnection.mockImplementation(() => {
      const socket = new EventEmitter();
      socket.write = jest.fn();
      socket.destroy = jest.fn();
      socket.setTimeout = jest.fn();
      process.nextTick(() =>
        socket.emit("error", Object.assign(new Error("ENOTFOUND"), { code: "ENOTFOUND" }))
      );
      return socket;
    });

    const result = await checkSmtp("nonexistent.example.com", "user@example.com");
    expect(result.result).toBe("unknown");
    expect(result.subresult).toBe("host_not_found");
  });

  // ── Unexpected close ───────────────────────────────────────────────────
  test("returns unknown on unexpected connection close", async () => {
    net.createConnection.mockImplementation(() => {
      const socket = new EventEmitter();
      socket.write = jest.fn();
      socket.destroy = jest.fn();
      socket.setTimeout = jest.fn();
      // No data ever arrives; socket just closes
      process.nextTick(() => socket.emit("close"));
      return socket;
    });

    const result = await checkSmtp("silent.example.com", "user@example.com");
    expect(result.result).toBe("unknown");
    expect(result.subresult).toBe("connection_closed_unexpectedly");
  });
});
