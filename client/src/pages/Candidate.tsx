import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { Ring, Spinner, useAsync, VBadge } from "../components/ui";
import type { Candidate, Verification } from "../types";
import { initials } from "./Results";

const TABS = ["Skills", "Experience", "Projects", "Achievements", "Links"] as const;

export default function CandidatePage() {
  const { id = "", cid = "" } = useParams();
  const { data, error, setData } = useAsync(() => api.candidate(id, cid), [id, cid]);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Projects");
  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <Spinner />;
  const c = data.candidate;
  const p = c.profile;

  const decide = async (d: "shortlist" | "reject") => {
    const next = c.decision === d ? null : d;
    await api.decide(id, cid, next);
    setData({ ...data, candidate: { ...c, decision: next } });
  };

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="card mb-6 p-6">
        <div className="flex items-center gap-4">
          <Link to={`/runs/${id}`} className="grid size-10 place-items-center rounded-full border border-line">←</Link>
          <div className="grid size-14 place-items-center rounded-full bg-brand-soft text-lg font-semibold text-brand-dark">{initials(p?.name)}</div>
          <div>
            <h1 className="text-2xl font-semibold">{p?.name ?? c.fileName}</h1>
            <p className="text-muted">{[data.title, p?.location, p?.yearsExperience != null ? `${p.yearsExperience} yrs exp` : null, p?.noticePeriod ? `${p.noticePeriod} notice` : null].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <Ring value={c.total} size={56} />
          <div>
            <div className="font-semibold">Role fit score</div>
            <div className="text-sm text-muted">Rank #{c.rank} of {data.total}</div>
          </div>
          <button onClick={() => decide("shortlist")} className={`btn ${c.decision === "shortlist" ? "btn-brand" : "btn-ghost"}`}>✓ Shortlist</button>
          <button onClick={() => decide("reject")} className={`btn ${c.decision === "reject" ? "bg-red-600 text-white" : "btn-ghost"}`}>✕ Not a fit</button>
          <span className="text-xs text-muted">
            Base {c.baseScore}%{c.verificationAdjustment ? ` · ${c.verificationAdjustment} for contradicted claims` : ""} · AI recommends, you decide
          </span>
        </div>
        {c.injectionWarning && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">⚠ {c.injectionWarning}</p>}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="card p-6">
            <div className="mb-4 flex justify-between"><h2 className="text-lg font-semibold">Scores by criterion</h2><span className="text-sm text-muted">Weighted against JD</span></div>
            {c.scores.map((s) => {
              const pct = Math.round((s.score / 4) * 100);
              return (
                <div key={s.criterionId} className="mb-4">
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{s.name} <span className="text-muted">· weight {s.weight}</span></span>
                    <span className={`font-semibold ${pct >= 70 ? "text-brand" : "text-amber-700"}`}>{s.score}/4 · {band(s.score)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100"><div className={`h-full rounded-full ${pct >= 70 ? "bg-brand" : "bg-amber-600"}`} style={{ width: `${pct}%` }} /></div>
                  <div className="mt-1 text-xs text-muted">
                    {s.evidence.matchedLine ? <>Quote: <i>"{s.evidence.matchedLine}"</i></> : <span className="text-red-600">No supporting line found in the resume{s.modelScore > s.score ? ` (model said ${s.modelScore}/4, capped by code)` : ""}</span>}
                    {s.reasoning && <> — {s.reasoning}</>}
                  </div>
                </div>
              );
            })}
            {c.mustHaves.length > 0 && (
              <div className="mt-2 border-t border-line pt-4">
                <h3 className="mb-2 text-sm font-semibold">Must-haves</h3>
                {c.mustHaves.map((m) => (
                  <div key={m.criterionId} className="mb-1 text-sm">
                    <span className={`chip mr-2 ${m.status === "pass" ? "bg-emerald-50 text-emerald-800" : m.status === "fail" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>{m.status}</span>
                    {m.name}{m.evidence.matchedLine && <span className="text-muted"> — "{m.evidence.matchedLine}"</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-6">
            <div className="mb-4 flex flex-wrap gap-1 border-b border-line pb-3">
              {TABS.map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-1.5 text-sm ${tab === t ? "bg-brand-soft font-medium text-brand-dark" : "text-muted"}`}>{t}</button>)}
            </div>
            <TabBody tab={tab} c={c} />
          </div>

          {c.interviewQuestions.length > 0 && (
            <div className="card p-6">
              <h2 className="mb-3 text-lg font-semibold">Suggested interview questions</h2>
              <ol className="list-decimal pl-5 text-sm leading-7">{c.interviewQuestions.map((q) => <li key={q}>{q}</li>)}</ol>
            </div>
          )}
        </div>

        <ResumeView c={c} />
      </div>
    </div>
  );
}

const band = (s: number) => ["None", "Mentioned", "Some", "Strong", "Exceptional"][s] ?? "";

function TabBody({ tab, c }: { tab: (typeof TABS)[number]; c: Candidate }) {
  const p = c.profile;
  if (!p) return <p className="text-muted">No profile extracted.</p>;
  if (tab === "Skills") return <div className="flex flex-wrap gap-2">{p.skills.map((s) => <span key={s} className="chip bg-canvas px-3 py-1 text-ink">{s}</span>)}</div>;
  if (tab === "Experience")
    return (
      <div className="flex flex-col gap-4">
        {p.experience.map((e) => (
          <div key={e.role + e.company}>
            <div className="font-semibold">{e.role} — {e.company} <span className="font-normal text-muted">({e.period})</span></div>
            <ul className="list-disc pl-5 text-sm text-muted">{e.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
          </div>
        ))}
        {p.experience.length === 0 && <p className="text-muted">No roles extracted.</p>}
      </div>
    );
  if (tab === "Achievements") return <ul className="list-disc pl-5 text-sm leading-7">{p.achievements.map((a) => <li key={a}>{a}</li>)}</ul>;
  if (tab === "Links")
    return (
      <div className="flex flex-col gap-3">
        {p.links.map((l) => <a key={l} href={/^https?:/.test(l) ? l : `https://${l}`} target="_blank" rel="noreferrer" className="font-mono text-sm text-brand">{l}</a>)}
        {c.verifications.filter((v) => v.project === "GitHub profile").map((v) => <VerificationCard key={v.project} v={v} />)}
      </div>
    );
  // Projects
  const verified = c.verifications.filter((v) => v.project !== "GitHub profile");
  return (
    <div className="flex flex-col gap-3">
      {verified.length === 0 && <p className="text-sm text-muted">Projects are verified for finalists only. {p.projects.length ? "This candidate was not a finalist." : "No projects listed."}</p>}
      {verified.map((v) => <VerificationCard key={v.project} v={v} quote={p.projects.find((x) => x.name === v.project)?.description} />)}
    </div>
  );
}

function VerificationCard({ v, quote }: { v: Verification; quote?: string }) {
  const [open, setOpen] = useState(v.status !== "claimed_only");
  return (
    <div className="rounded-2xl border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3"><span className="font-semibold">{v.claim}</span><VBadge s={v.status} /></div>
        <button onClick={() => setOpen(!open)} className="text-sm text-brand">How we verified this</button>
      </div>
      {open && (
        <div className="mt-3 border-t border-line pt-3 text-sm">
          <p><b>How:</b> {v.method}</p>
          <ul className="mt-2 flex flex-col gap-1">
            {v.checks.map((ch) => <li key={ch.tech} className="flex flex-wrap items-center gap-2"><VBadge s={ch.status} /> <b>{ch.tech}</b> <span className="text-muted">{ch.detail}</span></li>)}
          </ul>
          {!v.checks.length && <p className="mt-1"><b>Evidence found:</b> {v.evidence}</p>}
          {quote && <p className="mt-2 italic text-muted">Quoted resume line: "{quote}"</p>}
          {v.source && <a href={v.source} target="_blank" rel="noreferrer" className="mt-2 block font-mono text-xs text-brand">Source: {v.source.replace(/^https?:\/\//, "")}</a>}
        </div>
      )}
    </div>
  );
}

/** The resume text with every quoted line highlighted: indigo = scoring evidence, green/red = project verification. */
function ResumeView({ c }: { c: Candidate }) {
  const evidence = new Set(c.scores.map((s) => s.evidence.matchedLine).filter(Boolean) as string[]);
  const projectTone = (line: string) => {
    const v = c.verifications.find((x) => x.project !== "GitHub profile" && line.toLowerCase().includes(x.project.toLowerCase()));
    if (!v) return null;
    return v.status === "verified" ? "bg-emerald-50 text-emerald-900" : v.status === "contradicted" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900";
  };
  const lines = (c.text ?? "").split("\n");
  return (
    <div className="card h-fit p-6 xl:sticky xl:top-6">
      <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
        <span className="truncate font-semibold">▤ {c.fileName}</span>
        <span className="chip bg-brand-soft text-brand-dark">{evidence.size} quotes highlighted</span>
      </div>
      <div className="max-h-[70vh] overflow-auto rounded-2xl border border-line bg-canvas p-4 text-sm leading-6">
        {lines.map((l, i) => {
          const clean = l.replace(/^[\s•·▪●*-]+/, "").trim();
          const heading = /^[A-Z][A-Z &]{3,}$/.test(clean);
          const tone = projectTone(clean);
          const isEv = [...evidence].some((e) => clean && (clean === e || clean.includes(e) || e.includes(clean) && clean.length > 20));
          return (
            <div key={i} className={`${heading ? "mt-3 text-xs font-semibold tracking-wide text-muted" : ""} ${tone ? `rounded px-1 ${tone}` : isEv ? "rounded bg-brand-soft px-1 text-brand-dark" : ""}`}>
              {l || "\u00a0"}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
        <span><span className="mr-1 inline-block size-2 rounded-full bg-brand" />scoring evidence</span>
        <span><span className="mr-1 inline-block size-2 rounded-full bg-emerald-500" />verified project</span>
        <span><span className="mr-1 inline-block size-2 rounded-full bg-red-500" />contradicted</span>
      </div>
    </div>
  );
}
