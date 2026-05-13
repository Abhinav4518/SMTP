// src/utils/levenshtein.js
const { COMMON_DOMAINS, KNOWN_TYPOS } = require("../../config/domains");

/**
 * Computes the Levenshtein edit distance between two strings.
 * Uses the standard dynamic-programming approach (O(m*n) time, O(min(m,n)) space).
 */
function levenshteinDistance(a, b) {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  // Use two rows to save memory
  let prevRow = Array.from({ length: b.length + 1 }, (_, i) => i);
  let currRow = new Array(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    currRow[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      currRow[j] = Math.min(
        currRow[j - 1] + 1,      // insertion
        prevRow[j] + 1,           // deletion
        prevRow[j - 1] + cost     // substitution
      );
    }
    [prevRow, currRow] = [currRow, prevRow];
  }

  return prevRow[b.length];
}

/**
 * Suggests a "did you mean?" correction for a given email address.
 *
 * Strategy:
 *  1. Check the fast-lookup KNOWN_TYPOS map first.
 *  2. Fall back to fuzzy Levenshtein matching (distance ≤ 2) against COMMON_DOMAINS.
 *
 * Returns the corrected email string, or null if no suggestion found.
 */
function getDidYouMean(email) {
  if (!email || typeof email !== "string") return null;

  const atIndex = email.lastIndexOf("@");
  if (atIndex === -1) return null;

  const localPart = email.substring(0, atIndex);
  const domain = email.substring(atIndex + 1).toLowerCase();

  // 1. Check exact typo map
  if (KNOWN_TYPOS[domain]) {
    return `${localPart}@${KNOWN_TYPOS[domain]}`;
  }

  // 2. Fuzzy match with edit distance ≤ 2
  let bestMatch = null;
  let bestDistance = Infinity;
  const MAX_DISTANCE = 2;

  for (const knownDomain of COMMON_DOMAINS) {
    // Skip if domain is already correct
    if (domain === knownDomain) return null;

    const dist = levenshteinDistance(domain, knownDomain);
    if (dist <= MAX_DISTANCE && dist < bestDistance) {
      bestDistance = dist;
      bestMatch = knownDomain;
    }
  }

  return bestMatch ? `${localPart}@${bestMatch}` : null;
}

module.exports = { levenshteinDistance, getDidYouMean };
