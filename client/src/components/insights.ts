// Builds the plain-language "why they fit" and "worth checking" lists for a candidate.
// Facts the code checked itself (hidden instructions, failed essentials, project links that didn't match)
// always come first, then the AI's own reasons and concerns.
import type { Candidate } from "../types";

export interface Point { text: string; quote?: string | null; serious?: boolean }

export function reasonsOf(c: Candidate): Point[] {
  if (c.reasons?.length) return c.reasons.map((r) => ({ text: r.point, quote: r.evidence.matchedLine }));
  // Older screenings have no reasons yet: fall back to the best-scored criteria.
  return [...c.scores]
    .filter((s) => s.score >= 3 && s.evidence.matchedLine)
    .sort((a, b) => b.score * b.weight - a.score * a.weight)
    .slice(0, 3)
    .map((s) => ({ text: s.reasoning || s.name, quote: s.evidence.matchedLine }));
}

export function concernsOf(c: Candidate): Point[] {
  const out: Point[] = [];
  if (c.injectionWarning) out.push({ text: "The resume contains hidden text trying to instruct the AI. It was ignored.", serious: true });
  for (const m of c.mustHaves.filter((m) => m.status === "fail")) out.push({ text: `Does not show an essential requirement: ${m.name}`, serious: true });
  for (const v of c.verifications.filter((v) => v.status === "contradicted")) {
    const bad = v.checks.filter((k) => k.status === "contradicted").map((k) => k.tech);
    out.push({
      text: v.project === "GitHub profile" ? "The GitHub account on the resume doesn't exist" : `Project "${v.project}": the linked code doesn't use ${bad.join(", ") || "what the resume says"}`,
      serious: true,
    });
  }
  if (c.concerns?.length) out.push(...c.concerns.map((k) => ({ text: k.point, quote: k.evidence?.matchedLine })));
  else out.push(...c.gaps.map((g) => ({ text: g.replace(/^Gap:\s*/, "Little evidence of ") })));
  return out;
}

export const name = (c: Candidate) => c.profile?.name ?? c.fileName;

export const facts = (c: Candidate) => {
  const p = c.profile;
  const yrs = p?.yearsExperience != null ? `${p.yearsExperience} yrs experience${p.internshipYears ? ` (+${p.internshipYears} yrs internships)` : ""}` : null;
  return [p?.headline, yrs, p?.location, p?.noticePeriod ? `${p.noticePeriod} notice` : null].filter(Boolean).join(" · ");
};
