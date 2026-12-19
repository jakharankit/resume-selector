// Mirrors server/src/types.ts (only the fields the UI reads).
export interface Evidence { quote: string; matchedLine: string | null; match: "exact" | "close" | "missing" }
export interface CriterionScore { criterionId: string; name: string; weight: number; score: number; modelScore: number; reasoning: string; evidence: Evidence }
export interface MustHaveResult { criterionId: string; name: string; status: "pass" | "fail" | "unknown"; evidence: Evidence }
export interface Project { name: string; description: string; techClaims: string[]; links: string[] }
export interface Profile {
  name: string; headline: string; location: string | null; yearsExperience: number | null; internshipYears?: number | null; noticePeriod: string | null;
  links: string[]; skills: string[]; achievements: string[]; projects: Project[];
  experience: { role: string; company: string; period: string; highlights: string[] }[];
}
export type VStatus = "verified" | "claimed_only" | "contradicted" | "could_not_check";
export interface Verification { project: string; claim: string; status: VStatus; method: string; evidence: string; source: string | null; checks: { tech: string; status: VStatus; detail: string }[] }
export interface Candidate {
  id: string; fileName: string; status: string; error?: string; text?: string; injectionWarning: string | null;
  profile: Profile | null; scores: CriterionScore[]; mustHaves: MustHaveResult[]; mustHaveFailed: boolean;
  strengths: string[]; gaps: string[]; interviewQuestions: string[]; summary: string;
  oneLiner?: string; reasons?: { point: string; evidence: Evidence }[]; concerns?: { point: string; evidence: Evidence | null }[];
  baseScore: number; verificationAdjustment: number; total: number; rank: number | null; shortlisted: boolean;
  verifications: Verification[]; decision: "shortlist" | "reject" | null;
}
export interface Rubric { criteria: { id: string; name: string; description: string; weight: number; mustHave: boolean; keywords: string[] }[] }
export interface Run {
  id: string; createdAt: string; title: string; jd: string; shortlistSize: number; blind?: boolean; status: "processing" | "done" | "error";
  stage: string; provider: string; rubric: Rubric | null; candidates: Candidate[]; error?: string;
  summary: { headline: string; bullets: string[] } | null;
}
export interface RunListItem { id: string; title: string; createdAt: string; status: string; resumes: number; shortlisted: number; stage: string }
export interface Stats { screenings: number; screeningsThisWeek: number; resumes: number; shortlisted: number; notShortlisted: number; needsReview: number; shortlistRate: number; linksCheckedPct: number; avgShortlistScore: number; avgShortlistDelta: number; contradicted: number }
export interface Posting { title: string; summary: string; responsibilities: string[]; requirements: string[]; niceToHave: string[]; benefits: string[]; platforms: { name: string; reason: string }[]; markdown: string; offline: boolean }

export interface ShortlistedItem { runId: string; role: string; date: string; blind: boolean; applicants: number; candidate: Candidate }
