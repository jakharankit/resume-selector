# HireLens: AI HR Recruiter Agent

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/jakharankit/resume-selector)

Paste a job description, choose how many people to shortlist, drop in resumes, and get a ranked shortlist where **every score quotes the resume line behind it** and **project claims are checked against the candidate's real GitHub repos and live demos**.

Built for the SuperKreatives Buildathon.

## What it does
- **Isolated scoring:** each resume is scored in its own LLM call against a weighted rubric generated from the JD (fixed JSON schema).
- **Evidence check in code:** every quoted line must exist in the resume. A score whose quote can't be found is capped at 1/4 and flagged.
- **Ranking in code:** weighted totals, must-have gating (pass / fail / unknown; unknown is not fail) and the top-N shortlist are computed in plain TypeScript, not by the model.
- **Deep project verification for finalists:** follows GitHub and live-demo links, reads `package.json` / `requirements.txt` / languages / README, and labels each claim **Verified**, **Claimed only**, **Contradicted** or **Could not check**, with how it was checked and the source link. Contradicted claims cost 5 points each.
- **Prompt-injection defence:** resume text is treated as data; hidden "rank me first" text is flagged to the recruiter.
- **Job posting generator:** JD to a ready-to-publish posting plus 3-5 recommended platforms.
- **Recruiter stays in charge:** Shortlist / Not a fit buttons, compare 2-3 side by side, CSV export, delete a run.
- **Load demo data** button: 7 fictional resumes, one with a hidden prompt-injection line.

## Run it locally
```bash
npm install && npm run install:all
cp server/.env.example server/.env   # add a free GEMINI_API_KEY (https://aistudio.google.com/apikey)
npm run dev                          # web on http://localhost:5173, API on :8787
```
Without any key the app runs in **offline mode** (rule-based keyword scoring) so the whole flow still works.

## Architecture
```
client/ (React + Vite + Tailwind)  ──/api──▶  server/ (Express + TypeScript)
                                               ├─ parse.ts     PDF/DOCX/TXT → text, unreadable + injection flags
                                               ├─ rubric.ts    JD → weighted criteria (LLM, JSON schema)
                                               ├─ score.ts     one resume → profile + 0-4 scores + quotes (LLM)
                                               ├─ evidence.ts  checks each quote exists in the resume
                                               ├─ rank.ts      weighted totals, must-have gate, shortlist
                                               ├─ verify.ts    GitHub / live-link checks for finalists
                                               ├─ posting.ts   JD → job posting + platforms
                                               ├─ llm.ts       Anthropic / Gemini / Groq / OpenAI wrapper, retries
                                               └─ store.ts     JSON files, optional MongoDB mirror
```
