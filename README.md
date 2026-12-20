# HireLens: AI HR Recruiter Agent


Paste a job description, choose how many people to shortlist, drop in resumes, and get a ranked shortlist where **every score quotes the resume line behind it** and **project claims are checked against the candidate's real GitHub repos and live demos**.

Built for the SuperKreatives Buildathon.

## What it does
- **Isolated scoring:** each resume is scored in its own Claude Code call against a weighted rubric generated from the JD (fixed JSON schema).
- **Evidence check in code:** every quoted line must exist in the resume. A score whose quote can't be found is capped at 1/4 and flagged.
- **Ranking in code:** weighted totals, must-have gating (pass / fail / unknown; unknown is not fail) and the top-N shortlist are computed in plain TypeScript, not by the model.
- **Deep project verification for finalists:** follows GitHub and live-demo links, reads `package.json` / `requirements.txt` / languages / README, and labels each claim **Verified**, **Claimed only**, **Contradicted** or **Could not check**, with how it was checked and the source link. Contradicted claims cost 5 points each.
- **Prompt-injection defence:** resume text is treated as data; hidden "rank me first" text is flagged to the recruiter.
- **Job posting generator:** JD to a ready-to-publish posting plus 3-5 recommended platforms.
- **Recruiter stays in charge:** "Invite to interview" / "Not a fit" buttons, a **Shortlisted** page that groups everyone you chose by role (with spreadsheet export), compare 2-3 side by side, CSV export, delete a run.
- **Load demo data** button: 7 fictional resumes, one with a hidden prompt-injection line.

## Live demo
A public copy runs on a free host with a shared free Gemini key, so it has limits (a few screenings per visitor per hour, 15 resumes per screening, a daily cap). Each visitor only sees the screenings they started in their own browser; still, use the built-in demo data or fake resumes there. **Live link: https://hirelens-2wq5.onrender.com** (the free host sleeps when idle, so the first load can take about a minute).

Deploy your own copy: [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/jakharankit/resume-selector), then paste your own `GEMINI_API_KEY` (free at https://aistudio.google.com/apikey) when asked. The key stays on the server as a secret and is never in the repo or the website code.

## Run it locally
HireLens uses **Claude Code on your computer as its AI brain**. Every AI step (requirements, scoring each resume, summaries, the assistant) runs as a headless `claude -p` call with a fixed JSON schema, using the Claude account you're signed in with. **No API key is needed.**

**Quick start** (Node 20+ and Claude Code, signed in with your own Claude account):

```bash
git clone https://github.com/jakharankit/resume-selector.git && cd resume-selector && npm install && npm start
```
Then open **http://localhost:5173**. `npm install` also installs the server and client, so that is the only setup. No API key, no `.env` file.

Install Claude Code once if you don't have it (https://claude.com/claude-code), and sign in by running `claude` and typing `/login`. If the `claude` command isn't on your PATH, set `CLAUDE_BIN` to its full path.

The header shows **Claude Code · sonnet** with a green dot when it's ready. If Claude Code isn't signed in yet, the app tells you and can use an optional API key from `server/.env` as a fallback, or offline keyword scoring if there is none, so the flow always works.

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
                                               ├─ llm.ts       one wrapper: Claude Code (default) or an API key, JSON schema
                                               ├─ claudecode.ts finds `claude`, checks sign-in, runs `claude -p`
                                               └─ store.ts     JSON files, optional MongoDB mirror
```
