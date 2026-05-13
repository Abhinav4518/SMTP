# Email Verification Module

A Node.js module that verifies email addresses using SMTP protocol, with DNS MX lookup, syntax validation, and Levenshtein-based typo detection.

---

## Folder Structure

```
email-verification-module/
├── config/
│   └── domains.js          # Common domains, known typos, SMTP/result constants
├── src/
│   ├── validators/
│   │   └── syntaxValidator.js   # RFC-compliant email syntax validation
│   ├── utils/
│   │   ├── dnsLookup.js         # DNS MX record resolution
│   │   ├── smtpChecker.js       # Raw TCP SMTP RCPT TO check
│   │   └── levenshtein.js       # Levenshtein distance + getDidYouMean()
│   ├── verifyEmail.js           # Core verifyEmail() orchestrator
│   └── index.js                 # Public entry point + demo runner
├── tests/
│   ├── syntaxValidator.test.js  # 20+ syntax validation tests
│   ├── levenshtein.test.js      # Levenshtein distance + typo tests
│   ├── smtpChecker.test.js      # SMTP mock tests (550, 450, timeout, etc.)
│   └── verifyEmail.test.js      # Integration tests with mocked DNS + SMTP
├── package.json
└── README.md
```

---

## Setup

```bash
# Install dependencies
npm install

# Run all tests with coverage report
npm test

# Run demo with sample emails (no network needed for syntax/typo checks)
node src/index.js
```

---

## Usage

```js
const { verifyEmail, getDidYouMean } = require('./src/index');

// Full verification
const result = await verifyEmail('user@gmial.com');
console.log(result);
/*
{
  email: 'user@gmial.com',
  result: 'invalid',
  resultcode: 6,
  subresult: 'typo_detected',
  domain: 'gmial.com',
  mxRecords: [],
  didyoumean: 'user@gmail.com',
  executiontime: 0.001,
  error: 'Possible typo in domain: gmial.com',
  timestamp: '2026-02-11T10:30:00.000Z'
}
*/

// Typo check only
const suggestion = getDidYouMean('user@hotmial.com');
// → 'user@hotmail.com'
```

---

## Result Reference

| Field           | Type              | Description                                         |
|-----------------|-------------------|-----------------------------------------------------|
| `email`         | string            | Original input email                                |
| `result`        | string            | `"valid"` \| `"invalid"` \| `"unknown"`             |
| `resultcode`    | number            | `1` = valid, `3` = unknown, `6` = invalid           |
| `subresult`     | string            | Detailed reason (see below)                         |
| `domain`        | string \| null    | Domain part of the email                            |
| `mxRecords`     | string[]          | MX records found (sorted by priority)               |
| `didyoumean`    | string \| null    | Suggested correction if typo detected               |
| `executiontime` | number            | Time taken in seconds                               |
| `error`         | string \| null    | Error message if applicable                         |
| `timestamp`     | string (ISO 8601) | When the verification was performed                 |

### Subresult values

| Subresult                      | Meaning                                        |
|-------------------------------|------------------------------------------------|
| `mailbox_exists`              | SMTP confirmed mailbox exists (250)            |
| `mailbox_does_not_exist`      | SMTP rejected mailbox (550)                    |
| `typo_detected`               | Domain looks like a common typo                |
| `invalid_syntax`              | Email format is structurally wrong             |
| `no_mx_records`               | Domain has no mail servers                     |
| `greylisted`                  | Temporary rejection (450), try again later     |
| `connection_timeout`          | SMTP server did not respond in time            |
| `connection_refused`          | SMTP port blocked or not listening             |
| `connection_error`            | General TCP connection failure                 |
| `smtp_handshake_failed`       | EHLO/HELO rejected by server                   |
| `smtp_mail_from_rejected`     | MAIL FROM rejected by server                   |
| `unexpected_smtp_response`    | Unrecognised SMTP response code                |

---

## What to Deliver

1. **`src/`** — All source files (validators, utils, verifyEmail.js, index.js)
2. **`config/domains.js`** — Configuration constants
3. **`tests/`** — All test files (55+ individual test cases)
4. **`package.json`** — Dependencies and Jest configuration
5. **`README.md`** — This file

Run `npm test` to confirm all tests pass with coverage report.
