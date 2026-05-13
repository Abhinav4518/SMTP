// config/domains.js
// Common email domains for typo detection
const COMMON_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "icloud.com",
  "aol.com",
  "protonmail.com",
  "live.com",
  "msn.com",
  "me.com",
  "mac.com",
  "ymail.com",
  "googlemail.com",
];

// Known typo mappings for fast lookup (overrides fuzzy matching)
const KNOWN_TYPOS = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmail.con": "gmail.com",
  "yahooo.com": "yahoo.com",
  "yaho.com": "yahoo.com",
  "yahoo.co": "yahoo.com",
  "yahoo.cm": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "hotmial.com": "hotmail.com",
  "hotmil.com": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "hotmail.cm": "hotmail.com",
  "outlok.com": "outlook.com",
  "outloo.com": "outlook.com",
  "outlook.co": "outlook.com",
  "outlook.cm": "outlook.com",
  "icloud.co": "icloud.com",
  "protonmai.com": "protonmail.com",
  "protonmal.com": "protonmail.com",
};

// SMTP connection settings
const SMTP_CONFIG = {
  port: 25,
  timeout: 10000, // 10 seconds
  greetingTimeout: 5000,
};

// Result codes
const RESULT_CODES = {
  VALID: 1,
  UNKNOWN: 3,
  INVALID: 6,
};

// SMTP response codes
const SMTP_CODES = {
  READY: 220,
  OK: 250,
  WILL_FORWARD: 251,
  GREYLISTED: 450,
  MAILBOX_UNAVAILABLE: 550,
  USER_NOT_LOCAL: 551,
  MAILBOX_FULL: 552,
  BAD_SYNTAX: 553,
  TRANSACTION_FAILED: 554,
};

module.exports = {
  COMMON_DOMAINS,
  KNOWN_TYPOS,
  SMTP_CONFIG,
  RESULT_CODES,
  SMTP_CODES,
};
