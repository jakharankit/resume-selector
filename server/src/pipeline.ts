// The fixed, code-controlled pipeline for one screening run.
import { z } from "zod";
import { generateJSON, getProvider, isOffline, llmConcurrency } from "./llm.js";
import { injectionWarning, unreadableReason } from "./parse.js";
import { rankRun } from "./rank.js";
import { buildRubric } from "./rubric.js";
import { blindText, guessName } from "./blind.js";
import { scoreResume } from "./score.js";
import { saveRun } from "./store.js";
import { mapLimit } from "./util.js";
import { verifyCandidate } from "./verify.js";
import type { Candidate, Run } from "./types.js";

export function newCandidate(id: string, fileName: string, text: string): Candidate {
  return {
    id, fileName, status: "queued", text, injectionWarning: injectionWarning(text), profile: null,
    scores: [], mustHaves: [], mustHaveFailed: false, strengths: [], gaps: [], interviewQuestions: [], summary: "",
    baseScore: 0, verificationAdjustment: 0, total: 0, rank: null, shortlisted: false, verifications: [], decision: null,
  };
}

const touch = (run: Run, stage?: string) => { if (stage) run.stage = stage; saveRun(run); };

export async function processRun(run: Run) {
  try {
    run.provider = getProvider().label;
    touch(run, "Building the scoring rubric from the job description");
    run.rubric = run.rubric ?? (await buildRubric(run.jd));
    saveRun(run);
    const rubric = run.rubric;

    // Mark unreadable files up front. They are shown to the recruiter, never silently scored zero.
    for (const c of run.candidates) {
      const bad = unreadableReason(c.text);
      if (bad) { c.status = "unreadable"; c.error = bad; }
    }
    const todo = run.candidates.filter((c) => c.status === "queued");

    touch(run, `Scoring ${todo.length} resumes (each in its own isolated AI call)`);
    await mapLimit(todo, llmConcurrency(), async (c) => {
      try {
        c.status = "scoring"; saveRun(run);
        // Blind mode: the AI only sees the redacted text; the real name is added back for the recruiter afterwards.
        const seen = run.blind ? blindText(c.text) : c.text;
        Object.assign(c, await scoreResume(seen, rubric, run.title));
        if (run.blind && c.profile) c.profile.name = guessName(c.text) ?? c.fileName.replace(/\.[a-z]+$/i, "").replace(/[_-]+/g, " ");
        c.status = "done";
      } catch (e) {
        c.status = "error"; c.error = (e as Error).message;
      }
      rankRun(run); saveRun(run);
    });

    // Deep verification for finalists only: top 2N by score (links cost time and GitHub rate limit).
    rankRun(run);
    const finalists = run.candidates.filter((c) => c.status === "done").sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)).slice(0, run.shortlistSize * 2);
    touch(run, `Verifying projects for the top ${finalists.length} (following GitHub and live links)`);
    const toVerify = finalists.filter((c) => !c.verifications.length);
    for (const c of toVerify) c.status = "checking_links";
    saveRun(run);
    await mapLimit(toVerify, 3, async (c) => {
      try { c.verifications = c.profile ? await verifyCandidate(c.profile) : []; } catch { c.verifications = []; }
      c.status = "done";
      rankRun(run); saveRun(run);
    });

    rankRun(run);
    touch(run, "Writing the summary");
    run.summary = await summarize(run);
    run.status = "done";
    run.stage = "Done";
    saveRun(run);
  } catch (e) {
    run.status = "error"; run.error = (e as Error).message; run.stage = "Failed";
    saveRun(run);
  }
}

const SummarySchema = z.object({
  headline: z.string().describe("One plain sentence using applicantsScreened and recommendedForInterview, e.g. '3 of 7 applicants look ready for an interview'"),
  bullets: z.array(z.string()).describe("One bullet per shortlisted candidate: 'Name: the single strongest reason in everyday words'. Under 20 words each, no jargon"),
});

async function summarize(run: Run) {
  const picked = run.candidates.filter((c) => c.shortlisted).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  const name = (c: Candidate) => c.profile?.name ?? c.fileName;
  const fallback = {
    headline: `${picked.length} of ${run.candidates.length} applicants are recommended for an interview`,
    bullets: picked.map((c) => `${name(c)} (#${c.rank}) scores ${c.total}%${c.strengths.length ? `, strongest on ${c.strengths.slice(0, 2).join(" and ")}` : ""}.`),
  };
  if (isOffline() || !picked.length) return fallback;
  try {
    const data = picked.map((c) => ({ name: name(c), rank: c.rank, total: c.total, oneLiner: c.oneLiner, strengths: c.strengths, gaps: c.gaps, verified: c.verifications.map((v) => `${v.project}: ${v.status}`) }));
    return await generateJSON(SummarySchema, "You summarise a resume screening for a busy hiring manager who is not technical. Use short, everyday words and only the data given. The recommendation is advisory; the recruiter decides.", JSON.stringify({ applicantsScreened: run.candidates.length, recommendedForInterview: picked.length, recommended: data }), 1500);
  } catch { return fallback; }
}
