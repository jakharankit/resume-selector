# Flaw audit (19 Dec 2026)

## Fixed in this pass
1. **Gemini default model was retired for new keys** (`gemini-2.5-flash` returns 404). Now uses `gemini-flash-lite-latest` with automatic fallback to other free models when one is overloaded (503) or retired (404).
2. **AI calls could hang forever.** Added a 60 s timeout per call, retries with backoff on 429/5xx, and `max_tokens`.
3. **Runs stuck "In progress" after a server restart.** The server now resumes them on boot.
4. **A failed resume had no way back.** Added "Retry failed" on the results page (`POST /api/runs/:id/retry`).
5. **Finalists for link checks were picked by upload order, not rank.** Fixed.
6. **UI** rebuilt to the reference (top pill nav, glass cards, segmented gauge, chunky bars, glowing assistant) and checked against Nielsen's 10 heuristics:
   - System status: live pipeline with per-resume status, engine status pill, skeleton loaders, toasts.
   - Real-world language: "Shortlist size", score bands ("Strong", "Exceptional"), plain-English verification labels with hover help.
   - User control: Undo on decisions, removed files and shortlist size; confirm dialog before delete; Clear form.
   - Consistency: one set of buttons, chips, cards and badges on every page.
   - Error prevention: inline validation, file type/size/duplicate checks, buttons disabled until ready.
   - Recognition over recall: rubric shown next to results, legends on highlights, quick-prompt chips in the assistant, breadcrumbs.
   - Flexibility: search and filters (Shortlist / All ranked / Flags), Enter to send.
   - Minimalist design: one primary action per card.
   - Error recovery: friendly error states with "Try again" / "Retry failed".
   - Help: ⓘ tooltips on scores, must-haves, rubric and gauge.

## Fixed after the 21 real-resume test (run 0bc47b09 vs aff2df93)
- Unchecked claims (dead demo links, private repos, big monorepos) no longer cost points. Platane went from -10 to 0; Daniel Groen's expired demo domain is neutral.
- Only real libraries can be contradicted: Jamstack, MDX, "serverless", VR are no longer marked contradicted. Three.js is checked once. CDN script tags and A-Frame (built on Three.js) count as proof.
- Internships are listed separately and count at most half toward experience (Joao: 3.1 yrs full-time + 1.25 yrs internships).
- Result: 0 contradictions in the top 10 of the real set, while the demo set still catches Aarav's Three.js claim and a React claim on a pure C repo.
- Known limit: each run builds its own rubric from the JD, so scores can shift a few points between two runs of the same set.

## Clearer output (organiser feedback)
- Results page: one dark "short answer" card, three plain counts, then one card per person with a verdict in words, a one-line summary, "Why they fit" and "Worth checking". Numbers, rubric weights and the progress grid are gone from the main view.
- Candidate page: verdict + score + rank, the same two lists with the resume line behind each point, requirements rated in words (Excellent ... Not shown) with "Show proof", project checks summarised in one sentence, full profile collapsed.
- AI fixes found while testing: the model didn't know today's date, so "2021-Present" was under-counted and a 4.8-year React dev failed a "4+ years" must-have. Fixed with the date in the prompt, a "close calls are unknown" rule and a code consistency check. Two demo re-runs now give the same top 3 in the same order.

## Fairness and control
- Name-swap test (CLAUDE.md asks for it). Without blind mode, swapping only the name moved Kavya's score from 34 to 28 once and back again on the next try. Feeding the AI the exact same text twice moved it by the same amount, so the swing is the AI's own randomness, not the name. With blind mode on, the AI gets byte-identical text for all 28 name swaps tested, and the score cache gives identical scores.
- Blind mode is on by default and shows on the results page.
- Requirements can be reviewed and edited (renamed, re-weighted, made must-have, removed, added) before scoring.

## Still open (most important first)
1. **Not deployed yet.** Needs API on Render/Railway (env: `GEMINI_API_KEY`, `GITHUB_TOKEN`) and the web on Vercel (`VITE_API_URL`). Free Render sleeps; wake it before the demo.
2. **Scoring quality on the free "lite" model.** Mostly right, but it sometimes quotes a weak line (e.g. a 3D project line as "testing" evidence). The bigger free model was slow/overloaded during testing. Options: try `LLM_MODEL=gemini-flash-latest`, or add a short second-pass check.
5. **"Compare top 2N in one call" step not built**; ranking uses per-resume scores only (which is more explainable, but differs from the plan).
6. **No login.** Anyone with the URL can see all runs. Fine for a demo, not for real use.
7. **Free-tier limits.** Each run uses about N+3 AI calls; heavy testing can hit the daily cap.
8. **Submission pieces:** demo video, short write-up, AI-vs-human note.
