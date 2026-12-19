# Built by hand vs. by AI

Running list for the submission. All code was written inside the build window (19 Dec 2026 10:00 AM IST to 20 Dec 2026 10:00 AM IST); the commit history shows it.

| Part | Who | Notes |
|---|---|---|
| Product idea, feature list, what "good output" means | Owner | Decided what the recruiter sees, what must be quoted, what must be verified |
| Design direction | Owner | Stitch project "HireLens AI Recruiter Dashboard" and the Dribbble "Hire Gin" reference |
| Feedback from the organiser (output must be readable by a non-recruiter; use Claude Code, not an API) | Owner | Drove the plain-language results and the Claude Code brain |
| Decisions: blind screening, editable requirements, Claude Code as the engine, deploy later | Owner | Each is recorded in the CLAUDE.md decisions log |
| Backend pipeline (parse, rubric, scoring, evidence check, ranking) | Claude Code, directed and reviewed by owner | Scoring rules are in code, not in the model: weights, must-have gate, ranking |
| Project verification (GitHub / live-link checks) | Claude Code, reviewed by owner | Tested against known repos, plus 21 real resumes |
| Blind screening and the name-swap fairness test | Claude Code, reviewed by owner | 28/28 swaps gave identical AI input |
| Claude Code engine (`claudecode.ts`) | Claude Code, reviewed by owner | Headless `claude -p`, no tools, falls back to an API key or offline mode |
| Frontend (Home, Results, Candidate, Assistant) | Claude Code, from the owner's design | Reviewed in the browser, rewritten after organiser feedback |
| Live Assistant tools (write/improve JD, interview questions, Ask) | Claude Code, requested by owner | |
| Demo resumes | Claude Code | All fictional people; links point to public open-source repos only for the verifier |
| Bug audit and fixes | Claude Code, found by testing | See docs/audit.md |

## What the AI is trusted with, and what it isn't
- The model reads text and returns JSON in a fixed shape. It never ranks, never adds scores, and never decides who is shortlisted.
- Code checks every quoted line exists in the resume, computes the totals and the ranking, and caps scores whose quote can't be found.
- The recruiter makes the final decision; the UI says so.
