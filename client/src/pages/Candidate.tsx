import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { CardHead, Empty, Gauge, Info, Skeleton, toast, useAsync, VBadge } from "../components/ui";
import type { Candidate, Verification } from "../types";
import { Avatar } from "./Results";

const TABS = ["Projects", "Skills", "Experience", "Achievements", "Links"] as const;
const BAND = ["No evidence", "Mentioned", "Some hands-on", "Strong", "Exceptional"];

export default function CandidatePage() {
  const { id = "", cid = "" } = useParams();
  const { data, error, setData } = useAsync(() => api.candidate(id, cid), [id, cid]);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Projects");
  if (error) return <Empty icon="!" title="Couldn't load this candidate" text={error}><Link to={`/runs/${id}`} className="btn btn-ghost">Back to results</Link></Empty>;
  if (!data) return <div className="grid gap-6"><Skeleton className="h-40" /><Skeleton className="h-96" /></div>;
  const c = data.candidate;
  const p = c.profile;

  // Decision is the recruiter's; it can always be undone.
  const decide = async (d: "shortlist" | "reject") => {
    const before = c.decision;
    const next = c.decision === d ? null : d;
    const set = async (v: typeof next) => { await api.decide(id, cid, v); setData((x) => (x ? { ...x, candidate: { ...x.candidate, decision: v } } : x)); };
    await set(next);
    toast(next === "shortlist" ? `${p?.name ?? "Candidate"} marked as shortlisted` : next === "reject" ? `${p?.name ?? "Candidate"} marked as not a fit` : "Decision cleared", { undo: () => void set(before) });
  };

  return (
    <div className="rise">
      <nav className="mb-3 text-sm text-muted" aria-label="Breadcrumb"><Link to="/" className="hover:text-ink">Dashboard</Link> / <Link to={`/runs/${id}`} className="hover:text-ink">{data.title}</Link> / <span className="text-ink">{p?.name ?? c.fileName}</span></nav>

      <section className="glass mb-6 grid gap-6 p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div>
          <div className="flex items-center gap-4">
            <Link to={`/runs/${id}`} className="btn btn-ghost size-10 p-0" aria-label="Back to results">←</Link>
            <Avatar name={p?.name} size={60} />
            <div className="min-w-0">
              <h1 className="text-[28px] font-semibold tracking-tight">{p?.name ?? c.fileName}</h1>
              <p className="text-muted">{[p?.headline, p?.location, p?.yearsExperience != null ? `${p.yearsExperience} yrs exp${p.internshipYears ? ` (+${p.internshipYears} yrs internships)` : ""}` : null, p?.noticePeriod ? `${p.noticePeriod} notice` : null].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button onClick={() => decide("shortlist")} aria-pressed={c.decision === "shortlist"} className={`btn ${c.decision === "shortlist" ? "btn-brand" : "btn-ghost"}`}>✓ {c.decision === "shortlist" ? "Shortlisted" : "Shortlist"}</button>
            <button onClick={() => decide("reject")} aria-pressed={c.decision === "reject"} className={`btn ${c.decision === "reject" ? "btn-dark" : "btn-ghost"}`}>✕ Not a fit</button>
            <span className="ml-1 text-xs text-muted">AI recommends{c.shortlisted ? " shortlisting" : " not shortlisting"}. You decide.</span>
          </div>
          {c.injectionWarning && <p role="alert" className="mt-4 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">⚠ {c.injectionWarning}</p>}
          {c.mustHaveFailed && <p className="mt-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700">✕ Fails a must-have: {c.mustHaves.filter((m) => m.status === "fail").map((m) => m.name).join(", ")}. Kept off the shortlist.</p>}
        </div>
        <div className="flex items-center gap-4 rounded-3xl bg-white/70 px-5 py-3 ring-1 ring-line">
          <div>
            <div className="card-title">Role fit score</div>
            <div className="text-4xl font-semibold">{c.total}%</div>
            <div className="text-sm text-muted">Rank #{c.rank} of {data.total}</div>
            <div className="mt-1 text-xs text-muted">Base {c.baseScore}%{c.verificationAdjustment ? <span className="text-red-600"> {c.verificationAdjustment} contradicted claims</span> : ""}</div>
          </div>
          <Gauge value={c.total} size={190} />
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="glass p-6">
            <CardHead title="Scores by criterion"><Info text="Each criterion is scored 0-4 from the resume, and every score must quote a real line. If the quote isn't found in the resume, the code caps the score at 1." /></CardHead>
            <div className="grid gap-5">
              {c.scores.map((s) => {
                const pct = Math.round((s.score / 4) * 100);
                return (
                  <div key={s.criterionId}>
                    <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium">{s.name} <span className="font-normal text-muted">· weight {s.weight}</span></span>
                      <span className={`font-semibold ${pct >= 70 ? "text-brand" : pct >= 40 ? "text-amber-700" : "text-red-600"}`}>{s.score}/4 · {BAND[s.score]}</span>
                    </div>
                    <div className="flex gap-1">{[1, 2, 3, 4].map((i) => <span key={i} className={`h-2.5 flex-1 rounded-full transition-colors ${i <= s.score ? (pct >= 70 ? "bg-gradient-to-r from-[#6b6cf0] to-[#4f46e5]" : pct >= 40 ? "bg-amber-500" : "bg-red-400") : "bg-slate-200"}`} />)}</div>
                    <p className="mt-1.5 text-xs leading-5 text-muted">
                      {s.evidence.matchedLine
                        ? <>“<i className="text-ink">{s.evidence.matchedLine}</i>”{s.evidence.match === "close" && <span title="The AI paraphrased slightly; this is the closest real line."> (closest line)</span>}</>
                        : <span className="text-red-600">No supporting line found in the resume{s.modelScore > s.score ? ` (AI said ${s.modelScore}/4, capped by code)` : ""}.</span>}
                      {s.reasoning && <> · {s.reasoning}</>}
                    </p>
                  </div>
                );
              })}
            </div>
            {c.mustHaves.length > 0 && (
              <div className="mt-6 border-t border-line pt-4">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">Must-haves <Info text="Pass needs a quoted line. Unknown means the resume doesn't say either way, and never counts as a fail." /></h3>
                <ul className="grid gap-1.5">
                  {c.mustHaves.map((m) => (
                    <li key={m.criterionId} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className={`chip ${m.status === "pass" ? "bg-emerald-50 text-emerald-700" : m.status === "fail" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>{m.status === "pass" ? "✓ Pass" : m.status === "fail" ? "✕ Fail" : "? Unknown"}</span>
                      {m.name}{m.evidence.matchedLine && <span className="text-muted">— “{m.evidence.matchedLine}”</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="glass p-6">
            <div role="tablist" className="mb-5 flex flex-wrap gap-1 rounded-full bg-white/70 p-1 ring-1 ring-line">
              {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${tab === t ? "bg-ink text-white" : "text-slate-600 hover:text-ink"}`}>{t}</button>)}
            </div>
            <TabBody tab={tab} c={c} />
          </section>

          {c.interviewQuestions.length > 0 && (
            <section className="night p-6">
              <div className="text-sm text-indigo-200">Suggested interview questions</div>
              <p className="mt-1 text-xs text-indigo-300">Aimed at the weakest or least-proven claims.</p>
              <ol className="mt-4 grid gap-3 text-sm leading-6">{c.interviewQuestions.map((q, i) => <li key={q} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/10 text-xs">{i + 1}</span>{q}</li>)}</ol>
            </section>
          )}
        </div>

        <ResumeView c={c} />
      </div>
    </div>
  );
}

function TabBody({ tab, c }: { tab: (typeof TABS)[number]; c: Candidate }) {
  const p = c.profile;
  if (!p) return <Empty title="No profile" text="This resume couldn't be parsed into a profile." />;
  if (tab === "Skills") return p.skills.length ? <div className="flex flex-wrap gap-2">{p.skills.map((s) => <span key={s} className="chip bg-white px-3 py-1.5 text-ink ring-1 ring-line">{s}</span>)}</div> : <p className="text-muted">No skills listed.</p>;
  if (tab === "Experience")
    return p.experience.length ? (
      <ol className="relative grid gap-5 border-l-2 border-brand-soft pl-5">
        {p.experience.map((e) => (
          <li key={e.role + e.company} className="relative">
            <span className="absolute -left-[27px] top-1.5 size-3 rounded-full bg-brand ring-4 ring-brand-soft" />
            <div className="font-semibold">{e.role} — {e.company}</div>
            <div className="text-xs text-muted">{e.period}</div>
            <ul className="mt-1 list-disc pl-5 text-sm text-slate-600">{e.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
          </li>
        ))}
      </ol>
    ) : <p className="text-muted">No roles extracted.</p>;
  if (tab === "Achievements") return p.achievements.length ? <ul className="grid gap-2 text-sm">{p.achievements.map((a) => <li key={a} className="flex gap-2"><span className="text-brand">★</span>{a}</li>)}</ul> : <p className="text-muted">None listed.</p>;
  if (tab === "Links")
    return (
      <div className="flex flex-col gap-3">
        {p.links.length === 0 && <p className="text-muted">No links in this resume.</p>}
        {p.links.map((l) => <a key={l} href={/^https?:/.test(l) ? l : `https://${l}`} target="_blank" rel="noreferrer" className="font-mono text-sm text-brand hover:underline">{l} ↗</a>)}
        {c.verifications.filter((v) => v.project === "GitHub profile").map((v) => <VerificationCard key={v.project} v={v} />)}
      </div>
    );
  const checked = c.verifications.filter((v) => v.project !== "GitHub profile");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2 text-xs text-muted">
        {(["verified", "claimed_only", "contradicted", "could_not_check"] as const).map((s) => <VBadge key={s} s={s} />)}
        <span className="self-center">hover a badge for its meaning</span>
      </div>
      {checked.length === 0 && <p className="text-sm text-muted">{p.projects.length ? "Projects are checked for the top candidates only; this one wasn't in that group." : "No projects listed."}</p>}
      {checked.map((v) => <VerificationCard key={v.project} v={v} quote={p.projects.find((x) => x.name === v.project)?.description} />)}
    </div>
  );
}

function VerificationCard({ v, quote }: { v: Verification; quote?: string }) {
  const [open, setOpen] = useState(v.status === "contradicted" || v.status === "verified");
  return (
    <div className="rounded-3xl bg-white/80 p-4 ring-1 ring-line">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3"><span className="font-semibold">{v.claim}</span><VBadge s={v.status} /></div>
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="link">{open ? "Hide details" : "How we verified this"}</button>
      </div>
      {open && (
        <div className="rise mt-3 border-t border-line pt-3 text-sm">
          <p><b>How:</b> {v.method}</p>
          <ul className="mt-2 grid gap-1.5">
            {v.checks.map((ch) => <li key={ch.tech} className="flex flex-wrap items-center gap-2"><VBadge s={ch.status} /><b>{ch.tech}</b><span className="text-muted">{ch.detail}</span></li>)}
          </ul>
          {!v.checks.length && <p className="mt-1"><b>Evidence found:</b> {v.evidence}</p>}
          {quote && <p className="mt-2 italic text-muted">Resume says: “{quote}”</p>}
          {v.source && <a href={v.source} target="_blank" rel="noreferrer" className="mt-2 inline-block font-mono text-xs text-brand hover:underline">Source: {v.source.replace(/^https?:\/\//, "")} ↗</a>}
        </div>
      )}
    </div>
  );
}

/** The resume text with quoted lines highlighted: indigo = scoring evidence, green/red/amber = project checks. */
function ResumeView({ c }: { c: Candidate }) {
  const evidence = c.scores.map((s) => s.evidence.matchedLine).filter(Boolean) as string[];
  const tone = (line: string) => {
    const v = c.verifications.find((x) => x.project !== "GitHub profile" && line.toLowerCase().includes(x.project.toLowerCase()));
    if (v) return v.status === "verified" ? "bg-emerald-50 text-emerald-900 ring-emerald-200" : v.status === "contradicted" ? "bg-red-50 text-red-800 ring-red-200" : "bg-amber-50 text-amber-900 ring-amber-200";
    if (line && evidence.some((e) => line === e || line.includes(e) || (e.includes(line) && line.length > 20))) return "bg-brand-soft text-brand-dark ring-indigo-200";
    return "";
  };
  const lines = (c.text ?? "").split("\n");
  const count = new Set(evidence).size;
  return (
    <aside className="glass h-fit p-6 xl:sticky xl:top-24">
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="truncate font-semibold"><span className="text-brand">▤</span> {c.fileName}</span>
        <span className="chip bg-brand-soft text-brand-dark">{count} quote{count === 1 ? "" : "s"} highlighted</span>
      </div>
      <div className="max-h-[70vh] overflow-auto rounded-3xl bg-white p-5 text-sm leading-6 ring-1 ring-line">
        {lines.map((l, i) => {
          const clean = l.replace(/^[\s•·▪●*-]+/, "").trim();
          const heading = /^[A-Z][A-Z &]{3,}$/.test(clean);
          const t = heading ? "" : tone(clean);
          return <div key={i} className={heading ? "mt-4 mb-1 text-[11px] font-semibold tracking-widest text-muted" : t ? `my-0.5 rounded-lg px-1.5 ring-1 ${t}` : ""}>{l || "\u00a0"}</div>;
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-brand" />scoring evidence</span>
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-emerald-500" />verified project</span>
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-red-500" />contradicted</span>
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-amber-500" />unproven</span>
      </div>
    </aside>
  );
}
