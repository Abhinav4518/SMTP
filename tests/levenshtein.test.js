// tests/levenshtein.test.js
const { levenshteinDistance, getDidYouMean } = require("../src/utils/levenshtein");

describe("levenshteinDistance", () => {
  test("identical strings return 0", () => {
    expect(levenshteinDistance("gmail.com", "gmail.com")).toBe(0);
  });

  test("one insertion", () => {
    expect(levenshteinDistance("gmai.com", "gmail.com")).toBe(1);
  });

  test("one deletion", () => {
    expect(levenshteinDistance("gmaill.com", "gmail.com")).toBe(1);
  });

  test("one substitution", () => {
    expect(levenshteinDistance("gnail.com", "gmail.com")).toBe(1);
  });

  test("two edits (gmial → gmail)", () => {
    expect(levenshteinDistance("gmial.com", "gmail.com")).toBe(2);
  });

  test("empty string vs non-empty", () => {
    expect(levenshteinDistance("", "abc")).toBe(3);
  });

  test("completely different strings", () => {
    expect(levenshteinDistance("xyz", "abc")).toBe(3);
  });
});

describe("getDidYouMean", () => {
  // ── Known typos from the assignment ──────────────────────────────────────
  test("gmial.com → gmail.com", () => {
    expect(getDidYouMean("user@gmial.com")).toBe("user@gmail.com");
  });

  test("yahooo.com → yahoo.com", () => {
    expect(getDidYouMean("user@yahooo.com")).toBe("user@yahoo.com");
  });

  test("hotmial.com → hotmail.com", () => {
    expect(getDidYouMean("user@hotmial.com")).toBe("user@hotmail.com");
  });

  test("outlok.com → outlook.com", () => {
    expect(getDidYouMean("user@outlok.com")).toBe("user@outlook.com");
  });

  // ── Additional fuzzy matches ──────────────────────────────────────────────
  test("gmai.com → gmail.com (distance 1)", () => {
    expect(getDidYouMean("user@gmai.com")).toBe("user@gmail.com");
  });

  test("gamil.com → gmail.com (known typo)", () => {
    expect(getDidYouMean("user@gamil.com")).toBe("user@gmail.com");
  });

  // ── No suggestion for correct domains ────────────────────────────────────
  test("correct gmail.com returns null", () => {
    expect(getDidYouMean("user@gmail.com")).toBeNull();
  });

  test("correct yahoo.com returns null", () => {
    expect(getDidYouMean("user@yahoo.com")).toBeNull();
  });

  test("unknown/corporate domain returns null", () => {
    expect(getDidYouMean("user@mycorporate-domain.io")).toBeNull();
  });

  // ── Edge cases ────────────────────────────────────────────────────────────
  test("null input returns null", () => {
    expect(getDidYouMean(null)).toBeNull();
  });

  test("undefined input returns null", () => {
    expect(getDidYouMean(undefined)).toBeNull();
  });

  test("email without @ returns null", () => {
    expect(getDidYouMean("notanemail")).toBeNull();
  });

  test("preserves local part casing", () => {
    const result = getDidYouMean("JohnDoe@gmial.com");
    expect(result).toBe("JohnDoe@gmail.com");
  });
});
