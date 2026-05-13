// src/utils/smtpChecker.js
const net = require("net");
const { SMTP_CONFIG, SMTP_CODES } = require("../../config/domains");

/**
 * Connects to an SMTP server and checks if a mailbox exists using RCPT TO.
 *
 * Returns:
 * {
 *   result:    "valid" | "invalid" | "unknown",
 *   subresult: string,
 *   error:     string | null
 * }
 */
function checkSmtp(mxHost, email) {
  return new Promise((resolve) => {
    let resolved = false;
    let responseBuffer = "";
    let stage = "connect"; // connect → ehlo → mailfrom → rcptto → quit

    const safeResolve = (value) => {
      if (!resolved) {
        resolved = true;
        socket.destroy();
        resolve(value);
      }
    };

    const socket = net.createConnection({ host: mxHost, port: SMTP_CONFIG.port });

    // Overall timeout
    socket.setTimeout(SMTP_CONFIG.timeout);

    socket.on("timeout", () => {
      safeResolve({
        result: "unknown",
        subresult: "connection_timeout",
        error: `Connection timed out to ${mxHost}`,
      });
    });

    socket.on("error", (err) => {
      let subresult = "connection_error";
      if (err.code === "ECONNREFUSED") subresult = "connection_refused";
      if (err.code === "ENOTFOUND") subresult = "host_not_found";

      safeResolve({
        result: "unknown",
        subresult,
        error: err.message,
      });
    });

    socket.on("data", (data) => {
      responseBuffer += data.toString();

      // SMTP responses may arrive in chunks; process complete lines only
      const lines = responseBuffer.split("\r\n");
      responseBuffer = lines.pop(); // Keep incomplete last line in buffer

      for (const line of lines) {
        if (!line) continue;

        // Multi-line responses end with "CODE " (space after code means last line)
        // Lines with "CODE-" are continuation lines; skip them
        const codeMatch = line.match(/^(\d{3})([ -])(.*)/);
        if (!codeMatch) continue;

        const code = parseInt(codeMatch[1], 10);
        const isFinal = codeMatch[2] === " "; // '-' means continuation

        if (!isFinal) continue; // Wait for the final line of multi-line response

        handleResponse(code, line);
      }
    });

    socket.on("close", () => {
      if (!resolved) {
        safeResolve({
          result: "unknown",
          subresult: "connection_closed_unexpectedly",
          error: "Server closed the connection unexpectedly",
        });
      }
    });

    function send(command) {
      socket.write(command + "\r\n");
    }

    function handleResponse(code, line) {
      // Server greeting
      if (stage === "connect") {
        if (code === SMTP_CODES.READY) {
          stage = "ehlo";
          send("EHLO mail-verifier.local");
        } else {
          safeResolve({
            result: "unknown",
            subresult: "smtp_greeting_failed",
            error: `Unexpected greeting code ${code}: ${line}`,
          });
        }
        return;
      }

      // EHLO / HELO response
      if (stage === "ehlo") {
        if (code === SMTP_CODES.OK) {
          stage = "mailfrom";
          send("MAIL FROM:<verify@mail-verifier.local>");
        } else {
          // Try HELO as fallback
          stage = "ehlo_fallback";
          send("HELO mail-verifier.local");
        }
        return;
      }

      if (stage === "ehlo_fallback") {
        if (code === SMTP_CODES.OK) {
          stage = "mailfrom";
          send("MAIL FROM:<verify@mail-verifier.local>");
        } else {
          safeResolve({
            result: "unknown",
            subresult: "smtp_handshake_failed",
            error: `EHLO/HELO failed with code ${code}: ${line}`,
          });
        }
        return;
      }

      // MAIL FROM response
      if (stage === "mailfrom") {
        if (code === SMTP_CODES.OK) {
          stage = "rcptto";
          send(`RCPT TO:<${email}>`);
        } else {
          safeResolve({
            result: "unknown",
            subresult: "smtp_mail_from_rejected",
            error: `MAIL FROM rejected with code ${code}: ${line}`,
          });
        }
        return;
      }

      // RCPT TO response — this is the critical check
      if (stage === "rcptto") {
        stage = "quit";
        send("QUIT");

        if (code === SMTP_CODES.OK || code === SMTP_CODES.WILL_FORWARD) {
          safeResolve({ result: "valid", subresult: "mailbox_exists", error: null });
          return;
        }

        // 4xx greylisting / temporary errors → unknown
        if (code === SMTP_CODES.GREYLISTED || (code >= 400 && code < 500)) {
          safeResolve({ result: "unknown", subresult: "greylisted", error: null });
          return;
        }

        // 550 and related → mailbox does not exist
        if (
          code === SMTP_CODES.MAILBOX_UNAVAILABLE ||
          code === SMTP_CODES.USER_NOT_LOCAL ||
          code === SMTP_CODES.MAILBOX_FULL ||
          code === SMTP_CODES.BAD_SYNTAX ||
          code === SMTP_CODES.TRANSACTION_FAILED
        ) {
          safeResolve({ result: "invalid", subresult: "mailbox_does_not_exist", error: null });
          return;
        }

        // Other 5xx
        if (code >= 500 && code < 600) {
          safeResolve({ result: "invalid", subresult: "smtp_rejected", error: `Code ${code}: ${line}` });
          return;
        }

        safeResolve({
          result: "unknown",
          subresult: "unexpected_smtp_response",
          error: `Unexpected code ${code}: ${line}`,
        });
        return;
      }

      // QUIT response — just close
      if (stage === "quit") {
        safeResolve({ result: "unknown", subresult: "quit_ack", error: null });
      }
    }
  });
}

module.exports = { checkSmtp };
