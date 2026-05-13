// src/index.js
const { verifyEmail } = require("./verifyEmail");
const { getDidYouMean } = require("./utils/levenshtein");

module.exports = { verifyEmail, getDidYouMean };

// ─── Demo / manual run ────────────────────────────────────────────────────────
// Run directly: node src/index.js
if (require.main === module) {
  const testEmails = [
    "user@gmial.com",
    "hello@yahooo.com",
    "invalid-email",
    "missing@domain",
    "double@@at.com",
    "valid@example.com",
  ];

  (async () => {
    console.log("=".repeat(60));
    console.log("  Email Verification Module — Demo Run");
    console.log("=".repeat(60));

    for (const email of testEmails) {
      console.log(`\nVerifying: ${email}`);
      const result = await verifyEmail(email);
      console.log(JSON.stringify(result, null, 2));
      console.log("-".repeat(60));
    }
  })();
}
