// src/validators/syntaxValidator.js

/**
 * Validates an email address using regex and structural checks.
 * Returns { valid: boolean, reason: string | null }
 */
function validateSyntax(email) {
  // Handle null / undefined / non-string
  if (email === null || email === undefined) {
    return { valid: false, reason: "Email is null or undefined" };
  }

  if (typeof email !== "string") {
    return { valid: false, reason: "Email must be a string" };
  }

  // Empty string check
  if (email.trim() === "") {
    return { valid: false, reason: "Email cannot be empty" };
  }

  // Length check – RFC 5321 limits total address to 254 chars
  if (email.length > 254) {
    return { valid: false, reason: "Email exceeds maximum length of 254 characters" };
  }

  // Must contain exactly one '@'
  const atCount = (email.match(/@/g) || []).length;
  if (atCount === 0) {
    return { valid: false, reason: "Email must contain an '@' symbol" };
  }
  if (atCount > 1) {
    return { valid: false, reason: "Email must contain exactly one '@' symbol" };
  }

  const [localPart, domain] = email.split("@");

  // Local part checks
  if (!localPart || localPart.length === 0) {
    return { valid: false, reason: "Local part (before @) cannot be empty" };
  }
  if (localPart.length > 64) {
    return { valid: false, reason: "Local part exceeds maximum length of 64 characters" };
  }

  // Domain checks
  if (!domain || domain.length === 0) {
    return { valid: false, reason: "Domain part (after @) cannot be empty" };
  }
  if (domain.length > 255) {
    return { valid: false, reason: "Domain part exceeds maximum length of 255 characters" };
  }
  if (!domain.includes(".")) {
    return { valid: false, reason: "Domain must contain at least one dot" };
  }

  // Double dots
  if (email.includes("..")) {
    return { valid: false, reason: "Email cannot contain consecutive dots" };
  }

  // Leading/trailing dots in local part
  if (localPart.startsWith(".") || localPart.endsWith(".")) {
    return { valid: false, reason: "Local part cannot start or end with a dot" };
  }

  // Leading/trailing dots in domain
  if (domain.startsWith(".") || domain.endsWith(".")) {
    return { valid: false, reason: "Domain cannot start or end with a dot" };
  }

  // Leading/trailing hyphens in domain labels
  const domainLabels = domain.split(".");
  for (const label of domainLabels) {
    if (label.startsWith("-") || label.endsWith("-")) {
      return { valid: false, reason: `Domain label "${label}" cannot start or end with a hyphen` };
    }
    if (label.length === 0) {
      return { valid: false, reason: "Domain cannot have empty labels between dots" };
    }
  }

  // TLD must be at least 2 characters
  const tld = domainLabels[domainLabels.length - 1];
  if (tld.length < 2) {
    return { valid: false, reason: "Top-level domain must be at least 2 characters" };
  }

  // Full RFC 5322 regex (simplified but comprehensive)
  const emailRegex =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

  if (!emailRegex.test(email)) {
    return { valid: false, reason: "Email format is invalid" };
  }

  return { valid: true, reason: null };
}

module.exports = { validateSyntax };
