import { CONTRACT_LIMITS, CONTRACT_PATTERNS } from "./contract-limits.ts";

const DIACRITICS = /\p{Diacritic}/gu;
const NON_SLUG_RUNS = /[^a-z0-9]+/g;
const EDGE_DASHES = /^-+|-+$/g;
const LIGATURES: Readonly<Record<string, string>> = Object.freeze({ œ: "oe", æ: "ae", ß: "ss" });
const LIGATURE_PATTERN = new RegExp(`[${Object.keys(LIGATURES).join("")}]`, "g");

function isSlug(value: unknown): value is string {
  return (
    typeof value === "string" && value.length <= CONTRACT_LIMITS.slugCharacters && CONTRACT_PATTERNS.slug.test(value)
  );
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(LIGATURE_PATTERN, (letter) => LIGATURES[letter] ?? letter)
    .normalize("NFD")
    .replace(DIACRITICS, "")
    .replace(NON_SLUG_RUNS, "-")
    .replace(EDGE_DASHES, "")
    .slice(0, CONTRACT_LIMITS.slugCharacters)
    .replace(EDGE_DASHES, "");
}

export { isSlug, slugify };
