import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import Assistant from "../components/Assistant";
import { CardHead, confirmDialog, Empty, fmtDate, Gauge, Info, Ring, Skeleton, Spinner, StatusChip, Tag, toast, usePoll, VBadge } from "../components/ui";
import type { Candidate, Run } from "../types";

const FINISHED = ["done", "unreadable", "error", "checking_links"];
type Filter = "shortlist" | "all" | "flags";

export default function Results() {
  const { id = "" } = useParams();
  const [run, setRun] = useState<Run | null>(null);
  const [err, setErr] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [compare, setCompare] = useState(false);
  const [filter, setFilter] = useState<Filter>("shortlist");
  const [q, setQ] = useState("");
  const [poll, setPoll] = useState(0);
  const nav = useNavigate();

  // Poll while the pipeline runs; stop when done. `poll` restarts it after a retry.
  usePoll(async () => {
    try {
      const r = await api.run(id);
      setRun(r);
      return r.status !== "processing";
    } catch (e) { setErr((e as Error).message); return true; }
  }, 1500, [id, poll]);

  const ranked = useMemo(() => (run?.candidates ?? []).filter((c) => c.rank).sort((a, b) => a.rank! - b.rank!), [run]);
  if (err) return <Empty icon="!" title="Couldn't load this screening" text={err}><Link to="/" className="btn btn-ghost">Back to dashboard</Link></Empty>;
  if (!run) return <div className="grid gap-6"><Skeleton className="h-12 w-1/2" /><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;

  const short = ranked.filter((c) => c.shortlisted);
  const failed = run.candidates.filter((c) => c.status === "unreadable" || c.status === "error");
  const finished = run.candidates.filter((c) => FINISHED.includes(c.status)).length;
  const pct = run.status === "done" ? 100 : Math.round((finished / Math.max(1, run.candidates.length)) * 90);
  const flagged = (c: Candidate) => c.mustHaveFailed || !!c.injectionWarning || c.verifications.some((v) => v.status === "contradicted");
  const list = (filter === "shortlist" ? short : filter === "flags" ? ranked.filter(flagged) : ranked)
    .filter((c) => !q || `${c.profile?.name} ${c.fileName} ${c.strengths.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const avgShort = short.length ? Math.round(short.reduce((s, c) => s + c.total, 0) / short.length) : 0;

  const toggle = (cid: string) => {
    if (!picked.includes(cid) && picked.length >= 3) return toast("You can compare up to 3 candidates", { tone: "error" });
    setPicked((p) => (p.includes(cid) ? p.filter((x) => x !== cid) : [...p, cid]));
  };
  const changeN = async (n: number) => {
    const before = run.shortlistSize;
    await api.setSize(id, n); setRun(await api.run(id));
    toast(`Shortlist size set to ${n}`, { undo: async () => { await api.setSize(id, before); setRun(await api.run(id)); } });
  };
  const remove = async () => {
    if (!(await confirmDialog("Delete this screening?", `This permanently removes "${run.title}" and the parsed text of ${run.candidates.length} resumes. This can't be undone.`))) return;
    await api.remove(id); toast("Screening deleted"); nav("/");
  };
  const retry = async () => {
    try { const r = await api.retry(id); toast(`Retrying ${r.retried} resume(s)`); setPoll((x) => x + 1); } catch (e) { toast((e as Error).message, { tone: "error" }); }
  };

  return (
    <div className="rise">
      <nav className="mb-2 text-sm text-muted" aria-label="Breadcrumb"><Link to="/" className="hover:text-ink">Dashboard</Link> / <Link to="/screenings" className="hover:text-ink">Screenings</Link> / <span className="text-ink">{run.title}</span></nav>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[30px] font-semibold tracking-tight">{run.title}</h1>
            {run.status === "done" ? <span className="chip bg-emerald-50 text-emerald-700">{short.length} shortlisted of {run.candidates.length}</span> : <StatusChip status={run.status} />}
          </div>
          <p className="mt-1 text-muted">Screened {fmtDate(run.createdAt)} · {run.candidates.length} resumes · Engine: {run.provider}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={api.csvUrl(id)} className={`btn btn-ghost ${run.status !== "done" ? "pointer-events-none opacity-45" : ""}`} aria-disabled={run.status !== "done"}>↓ Export CSV</a>
          <button disabled={picked.length < 2} onClick={() => setCompare(true)} className="btn btn-dark" title={picked.length < 2 ? "Tick 2 or 3 candidates first" : ""}>⇄ Compare ({picked.length})</button>
        </div>
      </div>

      {/* Live pipeline: always visible so the recruiter knows what the system is doing. */}
      <section className="glass mb-6 p-6" aria-live="polite">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            {run.status === "processing" ? <Spinner /> : <span className="grid size-5 place-items-center rounded-full bg-emerald-500 text-[11px] text-white">✓</span>}
            <span className="text-lg font-semibold">Live verification pipeline</span>
            <span className="chip bg-brand-soft text-brand-dark">{finished} / {run.candidates.length} resumes</span>
          </div>
          <span className="text-sm text-muted">{pct}% · {run.stage}</span>
        </div>
        <div className="mb-5 flex gap-1" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          {Array.from({ length: 40 }, (_, i) => (
            <div key={i} className={`h-2.5 flex-1 rounded-full transition-colors duration-500 ${i < Math.round(pct / 2.5) ? "bg-gradient-to-r from-[#6b6cf0] to-[#4f46e5]" : "bg-slate-200/80"}`} />
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {run.candidates.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white/80 px-3 py-2 text-sm ring-1 ring-line" title={c.error ?? c.fileName}>
              <span className="truncate">{c.fileName}</span>
              <StatusChip status={c.status} />
            </div>
          ))}
        </div>
        {run.error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">The run stopped: {run.error}</p>}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" className="inline-flex rounded-full bg-white/70 p-1 ring-1 ring-line">
              {([["shortlist", `Shortlist (${short.length})`], ["all", `All ranked (${ranked.length})`], ["flags", `Flags (${ranked.filter(flagged).length})`]] as const).map(([k, label]) => (
                <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${filter === k ? "bg-ink text-white" : "text-slate-600 hover:text-ink"}`}>{label}</button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or skill" aria-label="Search candidates" className="field w-48 py-2 text-sm" />
              <label className="flex items-center gap-2 text-sm text-muted">
                Shortlist size
                <select value={run.shortlistSize} onChange={(e) => changeN(Number(e.target.value))} className="field w-auto py-2 pr-8 text-sm" disabled={run.status === "processing"}>
                  {Array.from({ length: Math.max(10, run.candidates.length) }, (_, i) => i + 1).map((i) => <option key={i}>{i}</option>)}
                </select>
              </label>
            </div>
          </div>
          <p className="mb-3 text-xs text-muted">Tick 2 or 3 candidates to compare them side by side.</p>

          <div className="flex flex-col gap-4">
            {list.map((c) => <CandidateCard key={c.id} c={c} runId={id} picked={picked.includes(c.id)} toggle={toggle} />)}
            {list.length === 0 && (
              run.status === "processing"
                ? <div className="glass p-6"><div className="mb-3 flex items-center gap-2 text-muted"><Spinner /> Scores appear here as each resume finishes.</div><Skeleton className="h-28" /></div>
                : <Empty title={q ? "No matches" : filter === "flags" ? "No flags" : "No one passed every must-have"} text={q ? "Try another name or skill." : filter === "flags" ? "No failed must-haves, contradicted claims or hidden instructions." : "Switch to “All ranked” to see everyone, or relax the must-haves in the JD."}>
                    {!q && filter === "shortlist" && <button className="btn btn-ghost" onClick={() => setFilter("all")}>Show all ranked</button>}
                  </Empty>
            )}
          </div>

          {failed.length > 0 && (
            <section className="glass mt-6 p-6">
              <CardHead title={`Needs a manual look (${failed.length})`}>
                {failed.some((c) => c.status === "error") && run.status !== "processing" && <button onClick={retry} className="btn btn-ghost">↻ Retry failed</button>}
              </CardHead>
              <ul className="grid gap-2 text-sm">
                {failed.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-2"><StatusChip status={c.status} /><b>{c.fileName}</b><span className="text-muted">{c.error}</span></li>)}
              </ul>
            </section>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-muted">Totals are computed in code from the per-criterion scores. The AI recommends; you decide.</span>
            <button className="btn btn-danger" onClick={remove}>Delete this screening</button>
          </div>
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          <section className="night p-6">
            <div className="text-sm text-indigo-200">AI Screening Summary</div>
            <h3 className="mt-3 text-xl font-semibold">{run.summary?.headline ?? (run.status === "processing" ? "Working on it…" : "Summary unavailable")}</h3>
            <ul className="mt-4 flex flex-col gap-3 text-sm leading-6 text-indigo-100">
              {run.summary?.bullets.map((b) => <li key={b} className="flex gap-2"><span className="text-violet">✓</span><span>{b}</span></li>)}
              {!run.summary && run.status === "processing" && <li className="flex items-center gap-2"><Spinner light /> Waiting for scores…</li>}
            </ul>
          </section>
          <section className="glass p-6">
            <CardHead title="Shortlist average"><Info text="Average total score of the shortlisted candidates. The total is the weighted rubric score, minus 5 points for each contradicted project claim." /></CardHead>
            <div className="text-4xl font-semibold">{avgShort}%</div>
            <div className="flex justify-center"><Gauge value={avgShort} size={240} /></div>
          </section>
          {run.rubric && (
            <section className="glass p-6">
              <CardHead title="Rubric used"><Info text="Built from your job description. Weight 1-5 is how much each criterion counts. 'Must' criteria gate the shortlist: a clear fail removes the candidate; 'unknown' never does." /></CardHead>
              <ul className="grid gap-3">
                {run.rubric.criteria.map((c) => (
                  <li key={c.id}>
                    <div className="mb-1 flex items-center justify-between gap-2 text-sm"><span className="font-medium">{c.name}{c.mustHave && <span className="chip ml-2 bg-red-50 text-red-600">must</span>}</span><span className="text-muted">×{c.weight}</span></div>
                    <div className="flex gap-1">{Array.from({ length: 5 }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < c.weight ? "bg-brand" : "bg-slate-200"}`} />)}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {run.status === "done" && <Assistant jd={run.jd} runId={id} title="Ask about this shortlist" />}
        </aside>
      </div>

      {compare && <Compare run={run} ids={picked} close={() => setCompare(false)} />}
    </div>
  );
}

export const initials = (name?: string) => (name ?? "?").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

export function Avatar({ name, size = 44 }: { name?: string; size?: number }) {
  // Stable pastel colour per name so people are easy to tell apart.
  const hue = [...(name ?? "?")].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
  return <div className="grid shrink-0 place-items-center rounded-full font-semibold" style={{ width: size, height: size, fontSize: size * 0.36, background: `hsl(${hue} 80% 93%)`, color: `hsl(${hue} 45% 35%)` }}>{initials(name)}</div>;
}

function CandidateCard({ c, runId, picked, toggle }: { c: Candidate; runId: string; picked: boolean; toggle: (id: string) => void }) {
  const p = c.profile;
  const best = [...c.scores].filter((s) => s.evidence.matchedLine).sort((a, b) => b.score * b.weight - a.score * a.weight)[0];
  return (
    <article className={`glass p-5 transition hover:-translate-y-0.5 ${picked ? "ring-2 ring-brand" : ""}`}>
      <div className="flex items-center gap-4">
        <input type="checkbox" checked={picked} onChange={() => toggle(c.id)} className="size-5 accent-brand" aria-label={`Compare ${p?.name ?? c.fileName}`} />
        <span className="w-9 text-xl font-semibold text-brand">#{c.rank}</span>
        <Avatar name={p?.name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-semibold">{p?.name ?? c.fileName}</span>
            {c.decision === "shortlist" && <span className="chip bg-brand text-white">✓ You shortlisted</span>}
            {c.decision === "reject" && <span className="chip bg-slate-200 text-slate-700">You passed</span>}
          </div>
          <div className="truncate text-sm text-muted">{[p?.headline, p?.yearsExperience != null ? `${p.yearsExperience} yrs${p.internshipYears ? ` + ${p.internshipYears} intern` : ""}` : null, p?.location, p?.noticePeriod ? `Notice: ${p.noticePeriod}` : null].filter(Boolean).join(" · ")}</div>
        </div>
        <Ring value={c.total} size={56} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {c.strengths.map((s) => <Tag key={s}>{s}</Tag>)}
        {c.gaps.map((g) => <Tag key={g} tone="gap">{g.startsWith("Gap") ? g : `Gap: ${g}`}</Tag>)}
        {c.mustHaveFailed && <Tag tone="gap">✕ Failed a must-have</Tag>}
        {c.verifications.filter((v) => v.status === "contradicted").slice(0, 1).map((v) => <VBadge key={v.project} s="contradicted" />)}
        {c.injectionWarning && <Tag tone="warn">⚠ Hidden AI instruction</Tag>}
      </div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-line pt-4">
        <p className="min-w-0 flex-1 text-sm text-muted">
          {c.summary}
          {best && <span className="mt-1 block text-ink">“<i>{best.evidence.matchedLine}</i>”</span>}
        </p>
        <Link to={`/runs/${runId}/candidates/${c.id}`} className="link shrink-0">Inspect proof →</Link>
      </div>
    </article>
  );
}

function Compare({ run, ids, close }: { run: Run; ids: string[]; close: () => void }) {
  const cs = ids.map((i) => run.candidates.find((c) => c.id === i)!).filter(Boolean);
  const bestOf = (f: (c: Candidate) => number) => Math.max(...cs.map(f));
  const row = (label: string, f: (c: Candidate) => React.ReactNode) => (
    <tr className="border-t border-line"><th scope="row" className="py-3 pr-4 text-left text-sm font-normal text-muted">{label}</th>{cs.map((c) => <td key={c.id} className="py-3 pr-4 align-top text-sm">{f(c)}</td>)}</tr>
  );
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/30 p-4 backdrop-blur-sm" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label="Compare candidates" className="glass rise max-h-[90vh] w-full max-w-5xl overflow-auto bg-white/95 p-7" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-semibold">Side-by-side comparison</h2><button onClick={close} className="btn btn-ghost" aria-label="Close">✕ Close</button></div>
        <table className="w-full">
          <thead><tr><th />{cs.map((c) => <th key={c.id} className="pb-3 text-left"><div className="flex items-center gap-3"><Avatar name={c.profile?.name} size={36} /><div><div>{c.profile?.name}</div><div className="text-xs font-normal text-brand">Rank #{c.rank}</div></div></div></th>)}</tr></thead>
          <tbody>
            {row("Total", (c) => <span className={`text-lg font-semibold ${c.total === bestOf((x) => x.total) ? "text-brand" : ""}`}>{c.total}%</span>)}
            {run.rubric?.criteria.map((k) => row(k.name, (c) => {
              const s = c.scores.find((x) => x.criterionId === k.id);
              const top = s && s.score === bestOf((x) => x.scores.find((y) => y.criterionId === k.id)?.score ?? 0);
              return s ? <span className={top ? "font-semibold text-brand" : ""}>{s.score}/4</span> : "–";
            }))}
            {row("Must-haves", (c) => c.mustHaves.map((m) => <div key={m.criterionId}>{m.status === "pass" ? "✓" : m.status === "fail" ? "✕" : "?"} {m.name}</div>))}
            {row("Experience", (c) => (c.profile?.yearsExperience != null ? `${c.profile.yearsExperience} yrs` : "–"))}
            {row("Notice period", (c) => c.profile?.noticePeriod ?? "–")}
            {row("Strengths", (c) => c.strengths.join(", "))}
            {row("Gaps", (c) => c.gaps.join(", ") || "–")}
            {row("Project checks", (c) => <div className="flex flex-col items-start gap-1">{c.verifications.map((v) => <span key={v.project} className="flex flex-wrap items-center gap-1">{v.project}: <VBadge s={v.status} /></span>)}{!c.verifications.length && "Not checked"}</div>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
