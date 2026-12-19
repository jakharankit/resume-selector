import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { CardHead, Empty, importance, Info, LEVEL, ordinal, Skeleton, toast, TONE, useAsync, VBadge, VerdictPill, verdictOf } from "../components/ui";
import { concernsOf, facts, name, reasonsOf } from "../components/insights";
import type { Candidate, Verification } from "../types";
import { Avatar, PointList } from "./Results";

const TABS = ["Experience", "Skills", "Achievements", "Links"] as const;

export default function CandidatePage() {
  const { id = "", cid = "" } = useParams();
  const { data, error, setData } = useAsync(() => api.candidate(id, cid), [id, cid]);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Experience");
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

  const reasons = reasonsOf(c);
  const concerns = concernsOf(c);
  const v = verdictOf(c);
  const projects = c.verifications.filter((x) => x.project !== "GitHub profile");
  const count = (s: string) => projects.filter((x) => x.status === s).length;

  return (
    <div className="rise">
      <nav className="mb-3 text-sm text-muted" aria-label="Breadcrumb"><Link to="/" className="hover:text-ink">Dashboard</Link> / <Link to={`/runs/${id}`} className="hover:text-ink">{data.title}</Link> / <span className="text-ink">{name(c)}</span></nav>

      {/* 1. Who, and the verdict in words */}
      <section className="glass mb-6 grid gap-6 p-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0">
          <div className="flex items-center gap-4">
            <Link to={`/runs/${id}`} className="btn btn-ghost size-10 shrink-0 p-0" aria-label="Back to results">←</Link>
            <Avatar name={p?.name} size={60} />
            <div className="min-w-0">
              <h1 className="text-[28px] font-semibold tracking-tight">{name(c)}</h1>
              <p className="text-muted">{facts(c)}</p>
            </div>
          </div>
          {(c.oneLiner || c.summary) && <p className="mt-5 max-w-3xl text-lg leading-7">{c.oneLiner || c.summary}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button onClick={() => decide("shortlist")} aria-pressed={c.decision === "shortlist"} className={`btn ${c.decision === "shortlist" ? "btn-brand" : "btn-ghost"}`}>✓ {c.decision === "shortlist" ? "Invited to interview" : "Invite to interview"}</button>
            <button onClick={() => decide("reject")} aria-pressed={c.decision === "reject"} className={`btn ${c.decision === "reject" ? "btn-dark" : "btn-ghost"}`}>✕ Not a fit</button>
            <span className="ml-1 text-sm text-muted">{c.shortlisted ? "HireLens recommends an interview." : "HireLens does not recommend this one."} You decide.</span>
          </div>
        </div>
        <div className="rounded-3xl bg-white/70 px-6 py-5 text-center ring-1 ring-line md:min-w-60">
          <VerdictPill c={c} big />
          <div className="mt-3 text-5xl font-semibold tracking-tight">{c.total}<span className="text-lg font-normal text-muted">/100</span></div>
          <div className="mt-1 text-sm text-muted">{ordinal(c.rank ?? 0)} of {data.total} applicants</div>
          <p className="mt-2 max-w-56 text-xs leading-5 text-muted">{v.note}{c.verificationAdjustment ? ` Lost ${-c.verificationAdjustment} points because a project didn't match its code.` : ""}</p>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* 2. Why / concerns, with the resume line behind each point */}
          <section className="glass grid gap-8 p-7 md:grid-cols-2">
            <PointList title="Why they fit" icon="✓" tone="text-emerald-600" items={reasons} empty="Nothing stood out with proof." quotes />
            <PointList title="Worth checking" icon="!" tone="text-amber-600" items={concerns} empty="Nothing major." quotes />
          </section>

          {/* 3. Requirement by requirement, details on demand */}
          <section className="glass p-7">
            <CardHead title="Requirement by requirement"><Info text="Each requirement from the job description is rated from the resume. A rating only counts if the AI quotes a real line; if the line isn't in the resume, the code lowers the rating." /></CardHead>
            <ul className="divide-y divide-line">
              {c.scores.map((s) => <Requirement key={s.criterionId} s={s} must={c.mustHaves.find((m) => m.criterionId === s.criterionId)} />)}
            </ul>
          </section>

          {/* 4. Project checks in plain words */}
          <section className="glass p-7">
            <CardHead title="Did their projects check out?"><Info text="For the top candidates we open the GitHub and demo links on the resume and look at the real code. Links we can't open never lower the score." /></CardHead>
            <p className="mb-4 text-[15px] leading-6">
              {projects.length === 0
                ? p?.projects.length ? "We only open links for the top candidates; this person wasn't in that group." : "No projects with links on this resume."
                : `We opened ${projects.length} project link${projects.length > 1 ? "s" : ""}: ${[count("verified") && `${count("verified")} confirmed`, count("contradicted") && `${count("contradicted")} didn't match`, count("could_not_check") && `${count("could_not_check")} couldn't be checked`, count("claimed_only") && `${count("claimed_only")} not provable`].filter(Boolean).join(", ")}.`}
            </p>
            <div className="flex flex-col gap-3">{projects.map((x) => <VerificationCard key={x.project} v={x} quote={p?.projects.find((y) => y.name === x.project)?.description} />)}</div>
          </section>

          {c.interviewQuestions.length > 0 && (
            <section className="night p-7">
              <div className="text-sm text-indigo-200">Questions to ask in the interview</div>
              <p className="mt-1 text-xs text-indigo-300">Aimed at what the resume doesn't prove yet.</p>
              <ol className="mt-4 grid gap-3 text-[15px] leading-6">{c.interviewQuestions.map((q, i) => <li key={q} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/10 text-xs">{i + 1}</span>{q}</li>)}</ol>
            </section>
          )}

          <details className="glass p-7">
            <summary className="cursor-pointer font-semibold">Full profile <span className="font-normal text-muted">(skills, jobs, achievements, links)</span></summary>
            <div role="tablist" className="mt-5 mb-5 flex flex-wrap gap-1 rounded-full bg-white/70 p-1 ring-1 ring-line">
              {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${tab === t ? "bg-ink text-white" : "text-slate-600 hover:text-ink"}`}>{t}</button>)}
            </div>
            <TabBody tab={tab} c={c} />
          </details>
        </div>

        <ResumeView c={c} />
      </div>
    </div>
  );
}

function Requirement({ s, must }: { s: Candidate["scores"][number]; must?: Candidate["mustHaves"][number] }) {
  const [open, setOpen] = useState(false);
  const lv = LEVEL[s.score];
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="font-medium">{s.name}</span>
          <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${must ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>{must ? "Essential" : importance(s.weight)}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex gap-1" aria-hidden>{[1, 2, 3, 4].map((i) => <span key={i} className={`h-2 w-6 rounded-full ${i <= s.score ? (s.score >= 3 ? "bg-emerald-500" : "bg-amber-400") : "bg-slate-200"}`} />)}</span>
          <span className={`w-32 rounded-full px-2.5 py-0.5 text-center text-xs font-semibold ring-1 ${TONE[lv.tone]}`}>{lv.label}</span>
        </div>
      </div>
      <p className="mt-1.5 text-sm leading-6 text-slate-600">
        {s.reasoning || (s.evidence.matchedLine ? "" : "The resume doesn't show this.")}
        {must?.status === "fail" && <b className="text-red-700"> Missing an essential requirement.</b>}
        {s.evidence.matchedLine && <button onClick={() => setOpen(!open)} aria-expanded={open} className="link ml-2 text-xs">{open ? "Hide proof" : "Show proof"}</button>}
      </p>
      {open && s.evidence.matchedLine && <p className="rise mt-2 rounded-xl bg-brand-soft/60 px-3 py-2 text-sm italic text-brand-dark">“{s.evidence.matchedLine}”{s.evidence.match === "close" && <span className="not-italic text-muted"> (closest real line)</span>}</p>}
      {!s.evidence.matchedLine && s.modelScore > s.score && <p className="mt-1 text-xs text-muted">The AI rated this higher but couldn't quote a real line, so the code lowered it.</p>}
    </li>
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
  return null;
}

function VerificationCard({ v, quote }: { v: Verification; quote?: string }) {
  const [open, setOpen] = useState(v.status === "contradicted");
  return (
    <div className="rounded-3xl bg-white/80 p-4 ring-1 ring-line">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3"><span className="font-semibold">{v.project}</span><VBadge s={v.status} /></div>
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="link">{open ? "Hide details" : "How we checked"}</button>
      </div>
      {open && (
        <div className="rise mt-3 border-t border-line pt-3 text-sm">
          <p className="text-muted">{v.method}</p>
          <ul className="mt-2 grid gap-1.5">
            {v.checks.map((ch) => <li key={ch.tech} className="flex flex-wrap items-center gap-2"><VBadge s={ch.status} /><b>{ch.tech}</b><span className="text-muted">{ch.detail}</span></li>)}
          </ul>
          {!v.checks.length && <p className="mt-1"><b>Evidence found:</b> {v.evidence}</p>}
          {quote && <p className="mt-2 italic text-muted">The resume says: “{quote}”</p>}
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
        <span className="chip bg-brand-soft text-brand-dark">{count} line{count === 1 ? "" : "s"} used as proof</span>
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
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-brand" />line used as proof</span>
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-emerald-500" />project confirmed</span>
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-red-500" />didn't match</span>
        <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-amber-500" />not proven</span>
      </div>
    </aside>
  );
}
