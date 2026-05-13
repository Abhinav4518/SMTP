// src/verifyEmail.js
const { validateSyntax } = require("./validators/syntaxValidator");
const { getMxRecords } = require("./utils/dnsLookup");
const { checkSmtp } = require("./utils/smtpChecker");
const { getDidYouMean } = require("./utils/levenshtein");
const { RESULT_CODES } = require("../config/domains");

/**
 * Maps a result string to its numeric result code.
 */
function toResultCode(result) {
  switch (result) {
    case "valid":   return RESULT_CODES.VALID;
    case "unknown": return RESULT_CODES.UNKNOWN;
    case "invalid": return RESULT_CODES.INVALID;
    default:        return RESULT_CODES.UNKNOWN;
  }
}

/**
 * Main email verification function.
 *
 * Performs:
 *  1. Syntax validation
 *  2. Typo / "did you mean?" detection
 *  3. DNS MX record lookup
 *  4. SMTP RCPT TO mailbox check
 *
 * @param {string} email - The email address to verify
 * @returns {Promise<object>} Structured verification result
 */
async function verifyEmail(email) {
  const startTime = Date.now();

  // Helper that builds the final result object
  const buildResult = ({
    result,
    subresult,
    domain = null,
    mxRecords = [],
    error = null,
    didyoumean = null,
  }) => ({
    email,
    result,
    resultcode: toResultCode(result),
    subresult,
    domain,
    mxRecords,
    didyoumean,
    executiontime: parseFloat(((Date.now() - startTime) / 1000).toFixed(3)),
    error,
    timestamp: new Date().toISOString(),
  });

  // ── Step 1: Syntax validation ────────────────────────────────────────────
  const syntax = validateSyntax(email);
  if (!syntax.valid) {
    // Check for typo even on syntactically invalid emails when possible
    const suggestion = typeof email === "string" ? getDidYouMean(email) : null;

    return buildResult({
      result: "invalid",
      subresult: suggestion ? "typo_detected" : "invalid_syntax",
      domain: extractDomain(email),
      error: syntax.reason,
      didyoumean: suggestion,
    });
  }

  const domain = email.split("@")[1].toLowerCase();

  // ── Step 2: Typo detection ───────────────────────────────────────────────
  const suggestion = getDidYouMean(email);
  if (suggestion) {
    return buildResult({
      result: "invalid",
      subresult: "typo_detected",
      domain,
      error: `Possible typo in domain: ${domain}`,
      didyoumean: suggestion,
    });
  }

  // ── Step 3: DNS MX lookup ────────────────────────────────────────────────
  const { mxRecords, error: dnsError } = await getMxRecords(domain);

  if (dnsError || mxRecords.length === 0) {
    return buildResult({
      result: "invalid",
      subresult: "no_mx_records",
      domain,
      mxRecords: [],
      error: dnsError || "No MX records found",
    });
  }

  // ── Step 4: SMTP check (try each MX in priority order) ──────────────────
  let lastSmtpResult = null;

  for (const mxHost of mxRecords) {
    const smtpResult = await checkSmtp(mxHost, email);
    lastSmtpResult = smtpResult;

    // Definitive answers — stop immediately
    if (smtpResult.result === "valid" || smtpResult.result === "invalid") {
      return buildResult({
        result: smtpResult.result,
        subresult: smtpResult.subresult,
        domain,
        mxRecords,
        error: smtpResult.error,
      });
    }

    // "unknown" — try next MX host before giving up
  }

  // All MX hosts returned unknown — report the last subresult
  return buildResult({
    result: "unknown",
    subresult: lastSmtpResult ? lastSmtpResult.subresult : "smtp_unreachable",
    domain,
    mxRecords,
    error: lastSmtpResult ? lastSmtpResult.error : "Could not reach any MX server",
  });
}

/**
 * Safely extracts domain from a potentially malformed email string.
 */
function extractDomain(email) {
  if (typeof email !== "string") return null;
  const parts = email.split("@");
  return parts.length >= 2 ? parts[parts.length - 1] : null;
}

module.exports = { verifyEmail };
