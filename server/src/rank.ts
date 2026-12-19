// Totals and ranking are computed here in plain code, never by the model.
import type { Candidate, Run } from "./types.js";

/** Weighted average of criterion scores (0-4) mapped to 0-100. */
export function baseScore(c: Candidate): number {
  const totalWeight = c.scores.reduce((s, x) => s + x.weight, 0);
  if (!totalWeight) return 0;
  const weighted = c.scores.reduce((s, x) => s + x.weight * (x.score / 4), 0);
  return Math.round((weighted / totalWeight) * 100);
}

/** Each contradicted project claim costs 5 points (max 15). Shown to the recruiter as its own line. */
export function verificationAdjustment(c: Candidate): number {
  const contradicted = c.verifications.filter((v) => v.status === "contradicted").length;
  return -Math.min(15, contradicted * 5);
}

/**
 * Order: candidates who did not fail a must-have first, then by total, then by base score.
 * Shortlist = top N of those with no failed must-have. Unreadable/error resumes are not ranked.
 */
export function rankRun(run: Run): void {
  for (const c of run.candidates) {
    if (c.status !== "done" && c.status !== "checking_links") continue;
    c.baseScore = baseScore(c);
    c.verificationAdjustment = verificationAdjustment(c);
    c.total = Math.max(0, Math.min(100, c.baseScore + c.verificationAdjustment));
    c.mustHaveFailed = c.mustHaves.some((m) => m.status === "fail");
  }
  const ranked = run.candidates
    .filter((c) => c.status === "done" || c.status === "checking_links")
    .sort((a, b) => Number(a.mustHaveFailed) - Number(b.mustHaveFailed) || b.total - a.total || b.baseScore - a.baseScore);
  ranked.forEach((c, i) => {
    c.rank = i + 1;
    c.shortlisted = !c.mustHaveFailed && i < run.shortlistSize;
  });
  for (const c of run.candidates) if (!ranked.includes(c)) { c.rank = null; c.shortlisted = false; }
}
