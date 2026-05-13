// src/utils/dnsLookup.js
const dns = require("dns").promises;

/**
 * Resolves MX records for a domain, sorted by priority (lowest = highest priority).
 * Returns { mxRecords: string[], error: string | null }
 */
async function getMxRecords(domain) {
  try {
    const records = await dns.resolveMx(domain);

    if (!records || records.length === 0) {
      return { mxRecords: [], error: "No MX records found for domain" };
    }

    // Sort by priority ascending (lower number = higher priority)
    const sorted = records
      .sort((a, b) => a.priority - b.priority)
      .map((r) => r.exchange);

    return { mxRecords: sorted, error: null };
  } catch (err) {
    if (err.code === "ENOTFOUND" || err.code === "ENODATA") {
      return { mxRecords: [], error: `Domain not found: ${domain}` };
    }
    if (err.code === "ETIMEOUT") {
      return { mxRecords: [], error: `DNS lookup timed out for domain: ${domain}` };
    }
    return { mxRecords: [], error: `DNS error: ${err.message}` };
  }
}

module.exports = { getMxRecords };
