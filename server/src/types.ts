// Shared data shapes for a screening run. The frontend mirrors these in client/src/types.ts.

export interface Criterion {
  id: string; // short slug, e.g. "react"
  name: string; // e.g. "React 18 & TypeScript"
  description: string;
  weight: number; // 1..5, set from the JD (editable later)
  mustHave: boolean;
  keywords: string[]; // used by offline mode and for highlighting
}

export interface Rubric {
  criteria: Criterion[];
}

export interface Evidence {
  quote: string; // what the model quoted
  matchedLine: string | null; // the real resume line it matched, null if not found
  match: "exact" | "close" | "missing";
}

export interface CriterionScore {
  criterionId: string;
  name: string;
  weight: number;
  score: number; // 0..4 after code checks
  modelScore: number; // 0..4 as the model gave it
  reasoning: string;
  evidence: Evidence;
}

export interface MustHaveResult {
  criterionId: string;
  name: string;
  status: "pass" | "fail" | "unknown";
  evidence: Evidence;
}

export interface Project {
  name: string;
  description: string;
  techClaims: string[];
  links: string[];
}

export interface Profile {
  name: string;
  headline: string;
  location: string | null;
  yearsExperience: number | null; // full-time only
  internshipYears?: number | null;
  noticePeriod: string | null;
  links: string[];
  skills: string[];
  experience: { role: string; company: string; period: string; highlights: string[] }[];
  projects: Project[];
  achievements: string[];
}

export type VerificationStatus = "verified" | "claimed_only" | "contradicted" | "could_not_check";

export interface Verification {
  project: string;
  claim: string; // what the resume claims, e.g. "3D configurator in React + Three.js"
  status: VerificationStatus;
  method: string; // how we checked, in plain words
  evidence: string; // what we found
  source: string | null; // URL we looked at
  checks: { tech: string; status: VerificationStatus; detail: string }[];
}

export type CandidateStatus =
  | "queued"
  | "reading"
  | "scoring"
  | "checking_links"
  | "done"
  | "unreadable"
  | "error";

export interface Candidate {
  id: string;
  fileName: string;
  status: CandidateStatus;
  error?: string;
  text: string;
  injectionWarning: string | null; // set when the resume contains text that looks like instructions to an AI
  profile: Profile | null;
  scores: CriterionScore[];
  mustHaves: MustHaveResult[];
  mustHaveFailed: boolean;
  strengths: string[];
  gaps: string[];
  interviewQuestions: string[];
  summary: string;
  oneLiner?: string; // plain-English verdict sentence
  reasons?: { point: string; evidence: Evidence }[]; // why they fit, each backed by a checked quote
  concerns?: { point: string; evidence: Evidence | null }[]; // what to check; null = something missing
  baseScore: number; // 0..100 weighted, computed in code
  verificationAdjustment: number; // points removed for contradicted claims
  total: number; // baseScore + adjustment, clamped
  rank: number | null;
  shortlisted: boolean;
  verifications: Verification[];
  decision: "shortlist" | "reject" | null; // the recruiter's call
}

export interface Run {
  ownerToken?: string; // secret given only to whoever started the run; needed to change or delete it
  blind?: boolean; // hide name, contact, gender, age and college from the AI
  id: string;
  createdAt: string;
  title: string;
  jd: string;
  shortlistSize: number;
  status: "processing" | "done" | "error";
  stage: string; // human-readable current step
  provider: string;
  rubric: Rubric | null;
  candidates: Candidate[];
  summary: { headline: string; bullets: string[] } | null;
  error?: string;
}
