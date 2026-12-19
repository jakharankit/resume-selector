import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { Ring, Spinner, StatusChip, Tag, usePoll, VBadge } from "../components/ui";
import type { Candidate, Run } from "../types";
import { Assistant } from "./Home";

const FINISHED = ["done", "unreadable", "error", "checking_links"];

export default function Results() {
  const { id = "" } = useParams();
  const [run, setRun] = useState<Run | null>(null);
  const [err, setErr] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [compare, setCompare] = useState(false);
  const [showRest, setShowRest] = useState(false);
  const nav = useNavigate();

  // Poll while the pipeline runs; stop when done.
  usePoll(async () => {
    try {
      const r = await api.run(id);
      setRun(r);
      return r.status !== "processing";
    } catch (e) { setErr((e as Error).message); return true; }
  });

  if (err) return <p className="text-red-600">{err}</p>;
  if (!run) return <Spinner />;

  const ranked = run.candidates.filter((c) => c.rank).sort((a, b) => a.rank! - b.rank!);
  const short = ranked.filter((c) => c.shortlisted);
  const rest = ranked.filter((c) => !c.shortlisted);
  const failed = run.candidates.filter((c) => c.status === "unreadable" || c.status === "error");
  const finished = run.candidates.filter((c) => FINISHED.includes(c.status)).length;
  const pct = run.status === "done" ? 100 : Math.round((finished / Math.max(1, run.candidates.length)) * 90);
  const toggle = (cid: string) => setPicked((p) => (p.includes(cid) ? p.filter((x) => x !== cid) : p.length < 3 ? [...p, cid] : p));
  const changeN = async (n: number) => { await api.setSize(id, n); setRun(await api.run(id)); };

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[28px] font-semibold">{run.title}</h1>
            {run.status === "done" && <span className="chip bg-emerald-50 text-emerald-800">{short.length} shortlisted of {run.candidates.length}</span>}
          </div>
          <p className="text-muted">
            Screened {new Date(run.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {run.rubric?.criteria.map((c) => c.name).join(", ") ?? "building rubric…"}
          </p>
        </div>
        <div className="flex gap-2">
          <a href={api.csvUrl(id)} className="btn btn-ghost">↓ Export CSV</a>
          <button disabled={picked.length < 2} onClick={() => setCompare(true)} className="btn btn-dark">⇄ Compare ({picked.length})</button>
        </div>
      </div>

      {/* Live pipeline */}
      <div className="card mb-6 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            {run.status === "processing" && <Spinner />}
            <span className="text-lg font-semibold">Live verification pipeline</span>
            <span className="chip bg-brand-soft text-brand-dark">{finished} / {run.candidates.length} resumes</span>
          </div>
          <span className="text-sm text-muted">{pct}% complete · {run.stage}</span>
        </div>
        <div className="mb-4 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} /></div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {run.candidates.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm">
              <span className="truncate">{c.fileName}</span>
              <StatusChip status={c.status} />
            </div>
          ))}
        </div>
        {run.error && <p className="mt-3 text-sm text-red-600">Run failed: {run.error}</p>}
        <p className="mt-3 text-xs text-muted">Engine: {run.provider}</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Ranked shortlist</h2>
            <div className="flex items-center gap-3 text-sm text-muted">
              Shortlist size
              <select value={run.shortlistSize} onChange={(e) => changeN(Number(e.target.value))} className="rounded-lg border border-line bg-white px-2 py-1">
                {Array.from({ length: Math.max(10, run.candidates.length) }, (_, i) => i + 1).map((i) => <option key={i}>{i}</option>)}
              </select>
              · tick 2 or 3 to compare
            </div>
          </div>
          <div className="flex flex-col gap-4">
            {short.map((c) => <CandidateCard key={c.id} c={c} runId={id} picked={picked.includes(c.id)} toggle={toggle} />)}
            {run.status === "done" && short.length === 0 && <p className="card p-5 text-muted">No candidate passed every must-have. See the full list below.</p>}
            {run.status === "processing" && short.length === 0 && <p className="card p-5 text-muted">Scores will appear here as each resume finishes.</p>}
          </div>

          {rest.length > 0 && (
            <div className="card mt-4">
              <button onClick={() => setShowRest(!showRest)} className="flex w-full items-center justify-between p-5">
                <span className="flex items-center gap-3 text-lg font-semibold">Not shortlisted <span className="chip bg-slate-100 text-slate-600">{rest.length} candidates</span></span>
                <span>{showRest ? "▴" : "▾"}</span>
              </button>
              {showRest && <div className="flex flex-col gap-3 px-5 pb-5">{rest.map((c) => <CandidateCard key={c.id} c={c} runId={id} picked={picked.includes(c.id)} toggle={toggle} />)}</div>}
            </div>
          )}

          {failed.length > 0 && (
            <div className="card mt-4 p-5">
              <h3 className="mb-2 font-semibold">Needs a manual look ({failed.length})</h3>
              {failed.map((c) => <p key={c.id} className="text-sm text-red-700">{c.fileName}: {c.error}</p>)}
            </div>
          )}

          <div className="mt-6 flex justify-between text-sm">
            <span className="text-muted">Scores are recommendations. Totals are computed in code from per-criterion scores.</span>
            <button className="text-red-600 hover:underline" onClick={async () => { if (confirm("Delete this run and all parsed resume text?")) { await api.remove(id); nav("/"); } }}>Delete this run</button>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="rounded-3xl bg-night p-6 text-white">
            <div className="mb-4 text-xs text-indigo-200">AI Screening Summary</div>
            <h3 className="text-xl font-semibold">{run.summary?.headline ?? "Working on it…"}</h3>
            <ul className="mt-4 flex flex-col gap-3 text-sm text-indigo-100">
              {run.summary?.bullets.map((b) => <li key={b} className="flex gap-2"><span>✓</span><span>{b}</span></li>)}
            </ul>
          </div>
          {run.rubric && (
            <div className="card p-5">
              <h3 className="mb-3 font-semibold">Rubric used</h3>
              {run.rubric.criteria.map((c) => (
                <div key={c.id} className="mb-2 flex justify-between gap-2 text-sm">
                  <span>{c.name}{c.mustHave && <span className="ml-1 chip bg-red-50 text-red-700">must</span>}</span>
                  <span className="text-muted">weight {c.weight}</span>
                </div>
              ))}
            </div>
          )}
          {run.status === "done" && <Assistant jd={run.jd} runId={id} />}
        </div>
      </div>

      {compare && <Compare run={run} ids={picked} close={() => setCompare(false)} />}
    </div>
  );
}

export const initials = (name?: string) => (name ?? "?").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

function CandidateCard({ c, runId, picked, toggle }: { c: Candidate; runId: string; picked: boolean; toggle: (id: string) => void }) {
  const p = c.profile;
  const best = [...c.scores].filter((s) => s.evidence.matchedLine).sort((a, b) => b.score * b.weight - a.score * a.weight)[0];
  return (
    <div className="card p-5">
      <div className="flex items-center gap-4">
        <input type="checkbox" checked={picked} onChange={() => toggle(c.id)} className="size-5 accent-brand" />
        <span className="w-8 text-xl font-semibold text-brand">#{c.rank}</span>
        <div className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft font-semibold text-brand-dark">{initials(p?.name)}</div>
        <div className="min-w-0 flex-1">
          <div className="text-lg font-semibold">{p?.name ?? c.fileName}</div>
          <div className="truncate text-sm text-muted">
            {[p?.yearsExperience != null ? `${p.yearsExperience} yrs exp` : null, p?.location, p?.noticePeriod ? `Notice: ${p.noticePeriod}` : null].filter(Boolean).join(" · ")}
          </div>
        </div>
        <Ring value={c.total} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {c.strengths.map((s) => <Tag key={s}>{s}</Tag>)}
        {c.gaps.map((g) => <Tag key={g} tone="gap">{g.startsWith("Gap") ? g : `Gap: ${g}`}</Tag>)}
        {c.mustHaveFailed && <Tag tone="gap">Failed a must-have</Tag>}
        {c.verifications.filter((v) => v.status === "contradicted").map((v) => <VBadge key={v.project} s="contradicted" />)}
        {c.injectionWarning && <span className="chip bg-amber-100 text-amber-900">⚠ Hidden AI instruction found</span>}
      </div>
      <div className="mt-4 flex items-end justify-between gap-4 border-t border-line pt-4">
        <p className="text-sm text-muted">
          {c.summary}
          {best && <> <i className="text-ink">"{best.evidence.matchedLine}"</i></>}
        </p>
        <Link to={`/runs/${runId}/candidates/${c.id}`} className="shrink-0 text-sm font-medium text-brand">Inspect proof →</Link>
      </div>
    </div>
  );
}

function Compare({ run, ids, close }: { run: Run; ids: string[]; close: () => void }) {
  const cs = ids.map((i) => run.candidates.find((c) => c.id === i)!).filter(Boolean);
  const row = (label: string, f: (c: Candidate) => React.ReactNode) => (
    <tr className="border-t border-line"><td className="py-2 pr-4 text-sm text-muted">{label}</td>{cs.map((c) => <td key={c.id} className="py-2 pr-4 align-top text-sm">{f(c)}</td>)}</tr>
  );
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={close}>
      <div className="card max-h-[90vh] w-full max-w-4xl overflow-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex justify-between"><h2 className="text-xl font-semibold">Side-by-side comparison</h2><button onClick={close}>✕</button></div>
        <table className="w-full">
          <thead><tr><th /> {cs.map((c) => <th key={c.id} className="pb-2 text-left">{c.profile?.name} <span className="text-brand">#{c.rank}</span></th>)}</tr></thead>
          <tbody>
            {row("Total", (c) => <b>{c.total}%</b>)}
            {run.rubric?.criteria.map((k) => row(k.name, (c) => { const s = c.scores.find((x) => x.criterionId === k.id); return s ? `${s.score}/4` : "–"; }))}
            {row("Must-haves", (c) => c.mustHaves.map((m) => `${m.name}: ${m.status}`).join(", ") || "–")}
            {row("Experience", (c) => (c.profile?.yearsExperience != null ? `${c.profile.yearsExperience} yrs` : "–"))}
            {row("Notice", (c) => c.profile?.noticePeriod ?? "–")}
            {row("Strengths", (c) => c.strengths.join(", "))}
            {row("Gaps", (c) => c.gaps.join(", ") || "–")}
            {row("Projects", (c) => <div className="flex flex-col gap-1">{c.verifications.map((v) => <span key={v.project}>{v.project}: <VBadge s={v.status} /></span>)}</div>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
