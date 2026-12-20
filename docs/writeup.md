# HireLens: write-up

## Problem
A recruiter gets hundreds of resumes for one job. Reading them takes days, the first and last ones get the most attention, and "AI scores" are usually a bare number nobody can check. Candidates also list projects nobody opens.

## Solution
Paste a job description, pick how many people to shortlist, drop in the resumes. HireLens returns a ranked shortlist a non-recruiter can read:
- a one-line verdict (Strong / Good / Partial / Weak match) and "Why they fit" / "Worth checking" lists;
- every reason quotes the exact resume line, and code confirms the line exists;
- the finalists' GitHub and live-demo links are opened and compared with what the resume claims (Confirmed / Not proven / Didn't match / Couldn't check);
- the recruiter can edit the requirements before scoring, and blind screening (on by default) hides name, gender, age and college from the AI;
- a Live Assistant writes a job description from a job title, improves one, drafts interview questions, and answers questions about the latest screening.

## Architecture
React + Vite front end, Express + TypeScript back end. The AI is Claude Code running on the host computer (`claude -p`, no tools, JSON-schema output, no API key); an API key or offline keyword mode is the fallback. Each resume is scored in its own isolated call. Code, not the model, does the weighting, the must-have gate, the evidence check and the ranking. See the README for the module map.

## Fairness and safety
- Resume text is treated as data; hidden "rank me first" text is flagged to the recruiter.
- Name-swap test: 28 of 28 swaps gave the AI identical input in blind mode; identical input always gets an identical score (cached).
- The tool recommends; the human decides. Each run can be deleted.

## Built by hand vs. by AI
See docs/ai-vs-human.md.

## Security (public demo)
- No secrets in the repo or the website code: the AI key lives only on the server (checked the built JavaScript and the full git history).
- Each visitor only sees, changes, downloads or deletes the screenings started in their own browser (a random per-screening token).
- Links found in resumes are only followed to public web addresses, never to the server's own network.
- Rate limits per visitor and per day, 15 resumes and 5 MB per file on the public copy, resume text treated as data (prompt-injection defence), spreadsheet cells guarded against formula injection, standard security headers.
