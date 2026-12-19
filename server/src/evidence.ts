// Code-side check that every quote the model gives really exists in the resume.
import type { Evidence } from "./types.js";

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[•·▪●]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const words = (s: string) => norm(s).split(/[^a-z0-9+#.]+/).filter((w) => w.length > 1);

export function resumeLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.replace(/^[\s•·▪●*-]+/, "").trim())
    .filter((l) => l.length > 0);
}

/**
 * exact: the quote appears word for word (ignoring case, spacing and curly quotes).
 * close: one resume line contains at least 80% of the quote's words (model paraphrased slightly).
 * missing: neither, so the claim is not backed by the resume.
 */
export function checkQuote(quote: string, text: string): Evidence {
  const q = norm(quote);
  if (!q) return { quote, matchedLine: null, match: "missing" };
  const lines = resumeLines(text);
  if (norm(text).includes(q)) {
    const line = lines.find((l) => norm(l).includes(q)) ?? lines.find((l) => q.includes(norm(l)) && norm(l).length > 15);
    return { quote, matchedLine: line ?? quote, match: "exact" };
  }
  const qWords = words(quote);
  if (qWords.length === 0) return { quote, matchedLine: null, match: "missing" };
  let best = { line: "", ratio: 0 };
  for (const l of lines) {
    const lw = new Set(words(l));
    const hit = qWords.filter((w) => lw.has(w)).length / qWords.length;
    if (hit > best.ratio) best = { line: l, ratio: hit };
  }
  if (best.ratio >= 0.8) return { quote, matchedLine: best.line, match: "close" };
  return { quote, matchedLine: null, match: "missing" };
}
