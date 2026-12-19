import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import Assistant from "../components/Assistant";
import { CardHead, confirmDialog, Empty, fmtDate, importance, LEVEL, ordinal, Skeleton, Spinner, StatusChip, toast, usePoll, VBadge, VerdictPill } from "../components/ui";
import { concernsOf, facts, name, type Point, reasonsOf } from "../components/insights";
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
  const flagged = (c: Candidate) => concernsOf(c).some((k) => k.serious);
  const list = (filter === "shortlist" ? short : filter === "flags" ? ranked.filter(flagged) : ranked)
    .filter((c) => !q || `${c.profile?.name} ${c.fileName} ${c.strengths.join(" ")} ${c.profile?.skills.join(" ")}`.toLowerCase().includes(q.toLowerCase()));

  const toggle = (cid: string) => {
    if (!picked.includes(cid) && picked.length >= 3) return toast("You can compare up to 3 candidates", { tone: "error" });
    setPicked((p) => (p.includes(cid) ? p.filter((x) => x !== cid) : [...p, cid]));
  };
  const changeN = async (n: number) => {
    const before = run.shortlistSize;
    await api.setSize(id, n); setRun(await api.run(id));
    toast(`Now recommending the top ${n}`, { undo: async () => { await api.setSize(id, before); setRun(await api.run(id)); } });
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
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[30px] font-semibold tracking-tight">{run.title}</h1>
          <p className="mt-1 text-muted">{run.candidates.length} resumes · screened {fmtDate(run.createdAt)}{run.blind && <span title="The AI never saw names, contact details, gender, age or college."> · 🛡 Blind screening</span>}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={api.csvUrl(id)} className={`btn btn-ghost ${run.status !== "done" ? "pointer-events-none opacity-45" : ""}`} aria-disabled={run.status !== "done"}>↓ Download spreadsheet</a>
          <button disabled={picked.length < 2} onClick={() => setCompare(true)} className="btn btn-dark" title={picked.length < 2 ? "Tick “Compare” on 2 or 3 candidates first" : ""}>⇄ Compare {picked.length ? `(${picked.length})` : ""}</button>
        </div>
      </div>

      {/* While working: a simple progress bar. When done: the answer, in one sentence. */}
      {run.status === "processing" ? (
        <section className="glass mb-8 p-6" aria-live="polite">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-lg font-semibold"><Spinner /> Reading the resumes…</div>
            <span className="text-sm text-muted">{finished} of {run.candidates.length} done · {run.stage}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-200/80" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-gradient-to-r from-[#6b6cf0] to-[#4f46e5] transition-all duration-700" style={{ width: `${pct}%` }} />
          </div>
          <details className="mt-4 text-sm"><summary className="cursor-pointer text-muted">See each file</summary>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {run.candidates.map((c) => <div key={c.id} className="flex items-center justify-between gap-2 rounded-2xl bg-white/80 px-3 py-2 ring-1 ring-line" title={c.error ?? c.fileName}><span className="truncate">{c.fileName}</span><StatusChip status={c.status} /></div>)}
            </div>
          </details>
        </section>
      ) : (
        <section className="night mb-8 grid gap-6 p-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div>
            <div className="text-sm text-indigo-200">The short answer</div>
            <h2 className="mt-2 text-2xl font-semibold leading-snug md:text-[28px]">{run.summary?.headline ?? `${short.length} of ${run.candidates.length} applicants are recommended for an interview`}</h2>
            {run.summary?.bullets.length ? (
              <ul className="mt-4 grid gap-2 text-[15px] leading-6 text-indigo-100">
                {run.summary.bullets.map((b) => <li key={b} className="flex gap-2.5"><span className="mt-0.5 text-violet">✓</span><span>{b}</span></li>)}
              </ul>
            ) : null}
            {run.error && <p role="alert" className="mt-4 rounded-xl bg-red-500/20 p-3 text-sm">The run stopped: {run.error}</p>}
          </div>
          <div className="grid grid-cols-3 gap-3 md:grid-cols-1">
            <Stat n={short.length} label="Recommended" />
            <Stat n={ranked.filter(flagged).length} label="Need a second look" />
            <Stat n={run.candidates.length} label="Resumes read" />
          </div>
        </section>
      )}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" className="inline-flex flex-wrap rounded-full bg-white/70 p-1 ring-1 ring-line">
              {([["shortlist", `Recommended (${short.length})`], ["all", `Everyone (${ranked.length})`], ["flags", `Need a second look (${ranked.filter(flagged).length})`]] as const).map(([k, label]) => (
                <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${filter === k ? "bg-ink text-white" : "text-slate-600 hover:text-ink"}`}>{label}</button>
              ))}
            </div>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a name or skill" aria-label="Search candidates" className="field w-56 py-2 text-sm" />
          </div>

          <div className="flex flex-col gap-5">
            {list.map((c) => <CandidateCard key={c.id} c={c} total={ranked.length} runId={id} picked={picked.includes(c.id)} toggle={toggle} />)}
            {list.length === 0 && (
              run.status === "processing"
                ? <div className="glass p-6"><div className="mb-3 flex items-center gap-2 text-muted"><Spinner /> People appear here as each resume is finished.</div><Skeleton className="h-28" /></div>
                : <Empty title={q ? "No matches" : filter === "flags" ? "Nothing needs a second look" : "No one meets every essential requirement"} text={q ? "Try another name or skill." : filter === "flags" ? "No missing essentials, mismatched projects or hidden instructions." : "Switch to “Everyone” to see the full ranking."}>
                    {!q && filter === "shortlist" && <button className="btn btn-ghost" onClick={() => setFilter("all")}>Show everyone</button>}
                  </Empty>
            )}
          </div>

          {failed.length > 0 && (
            <section className="glass mt-6 p-6">
              <CardHead title={`Couldn't read ${failed.length} file${failed.length > 1 ? "s" : ""}`}>
                {failed.some((c) => c.status === "error") && run.status !== "processing" && <button onClick={retry} className="btn btn-ghost">↻ Try again</button>}
              </CardHead>
              <ul className="grid gap-2 text-sm">
                {failed.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-2"><b>{c.fileName}</b><span className="text-muted">{c.error ?? "The text could not be extracted. Please check this one by hand."}</span></li>)}
              </ul>
            </section>
          )}

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-muted">HireLens recommends. You make the decision.</span>
            <button className="btn btn-danger" onClick={remove}>Delete this screening</button>
          </div>
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          {run.rubric && (
            <section className="glass p-6">
              <h2 className="card-title">How we judged</h2>
              <p className="mt-1 mb-4 text-sm leading-6 text-muted">We turned the job description into these requirements and checked every resume against them. Every point needs a real line from the resume as proof.</p>
              <ul className="grid gap-2.5">
                {run.rubric.criteria.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-3 text-sm">
                    <span className="font-medium">{c.name}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${c.mustHave ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>{c.mustHave ? "Essential" : importance(c.weight)}</span>
                  </li>
                ))}
              </ul>
              <label className="mt-5 flex items-center justify-between gap-2 border-t border-line pt-4 text-sm text-muted">
                How many to recommend
                <select value={run.shortlistSize} onChange={(e) => changeN(Number(e.target.value))} className="field w-auto py-1.5 pr-8 text-sm" disabled={run.status === "processing"}>
                  {Array.from({ length: Math.max(10, run.candidates.length) }, (_, i) => i + 1).map((i) => <option key={i}>{i}</option>)}
                </select>
              </label>
            </section>
          )}
          {run.status === "done" && <Assistant jd={run.jd} runId={id} title="Ask about these candidates" />}
        </aside>
      </div>

      {compare && <Compare run={run} ids={picked} close={() => setCompare(false)} />}
    </div>
  );
}

const Stat = ({ n, label }: { n: number; label: string }) => (
  <div className="rounded-2xl bg-white/10 px-5 py-3 ring-1 ring-white/15 md:min-w-44">
    <div className="text-3xl font-semibold">{n}</div>
    <div className="text-xs text-indigo-200">{label}</div>
  </div>
);

export const initials = (name?: string) => (name ?? "?").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

export function Avatar({ name, size = 44 }: { name?: string; size?: number }) {
  // Stable pastel colour per name so people are easy to tell apart.
  const hue = [...(name ?? "?")].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
  return <div className="grid shrink-0 place-items-center rounded-full font-semibold" style={{ width: size, height: size, fontSize: size * 0.36, background: `hsl(${hue} 80% 93%)`, color: `hsl(${hue} 45% 35%)` }}>{initials(name)}</div>;
}

function CandidateCard({ c, total, runId, picked, toggle }: { c: Candidate; total: number; runId: string; picked: boolean; toggle: (id: string) => void }) {
  const reasons = reasonsOf(c).slice(0, 2);
  const concerns = concernsOf(c).slice(0, 2);
  const to = `/runs/${runId}/candidates/${c.id}`;
  return (
    <article className={`glass p-6 transition hover:-translate-y-0.5 ${picked ? "ring-2 ring-brand" : ""}`}>
      <div className="flex items-start gap-4">
        <Avatar name={c.profile?.name} size={48} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link to={to} className="text-lg font-semibold hover:text-brand">{name(c)}</Link>
            <VerdictPill c={c} />
            {c.decision === "shortlist" && <span className="chip bg-brand text-white">✓ You picked</span>}
            {c.decision === "reject" && <span className="chip bg-slate-200 text-slate-700">You passed</span>}
          </div>
          <div className="mt-0.5 truncate text-sm text-muted">{facts(c)}</div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-2xl font-semibold leading-none">{c.total}<span className="text-sm font-normal text-muted">/100</span></div>
          <div className="mt-1 text-xs text-muted">{ordinal(c.rank ?? 0)} of {total}</div>
        </div>
      </div>

      {(c.oneLiner || c.summary) && <p className="mt-4 text-[15px] leading-6 text-ink">{c.oneLiner || c.summary}</p>}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <PointList title="Why they fit" icon="✓" tone="text-emerald-600" items={reasons} empty="Nothing stood out with proof." />
        <PointList title="Worth checking" icon="!" tone="text-amber-600" items={concerns} empty="Nothing major." />
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={picked} onChange={() => toggle(c.id)} className="size-4 accent-brand" /> Compare
        </label>
        <Link to={to} className="link">See full report →</Link>
      </div>
    </article>
  );
}

export function PointList({ title, icon, tone, items, empty, quotes }: { title: string; icon: string; tone: string; items: Point[]; empty: string; quotes?: boolean }) {
  return (
    <div>
      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{title}</div>
      {items.length === 0 && <p className="text-sm text-muted">{empty}</p>}
      <ul className="grid gap-2.5">
        {items.map((it) => (
          <li key={it.text} className="flex gap-2.5 text-sm leading-6">
            <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${it.serious ? "bg-red-100 text-red-600" : `bg-slate-100 ${tone}`}`}>{icon}</span>
            <span className={it.serious ? "text-red-700" : ""}>
              {it.text}
              {quotes && it.quote && <span className="mt-1 block text-[13px] italic leading-5 text-muted">“{it.quote}”</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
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
            {row("Overall", (c) => <div className="flex flex-col items-start gap-1"><VerdictPill c={c} /><span className={`font-semibold ${c.total === bestOf((x) => x.total) ? "text-brand" : ""}`}>{c.total}/100</span></div>)}
            {run.rubric?.criteria.map((k) => row(k.name, (c) => {
              const s = c.scores.find((x) => x.criterionId === k.id);
              const top = s && s.score === bestOf((x) => x.scores.find((y) => y.criterionId === k.id)?.score ?? 0);
              return s ? <span className={top ? "font-semibold text-brand" : ""}>{LEVEL[s.score].label}</span> : "–";
            }))}
            {row("Essentials", (c) => c.mustHaves.map((m) => <div key={m.criterionId}>{m.status === "pass" ? "✓ Has" : m.status === "fail" ? "✕ Missing" : "? Not stated"}: {m.name}</div>))}
            {row("Experience", (c) => (c.profile?.yearsExperience != null ? `${c.profile.yearsExperience} yrs` : "–"))}
            {row("Notice period", (c) => c.profile?.noticePeriod ?? "–")}
            {row("Why they fit", (c) => reasonsOf(c).slice(0, 2).map((r) => <div key={r.text}>✓ {r.text}</div>))}
            {row("Worth checking", (c) => concernsOf(c).slice(0, 2).map((r) => <div key={r.text}>! {r.text}</div>) )}
            {row("Project checks", (c) => <div className="flex flex-col items-start gap-1">{c.verifications.map((v) => <span key={v.project} className="flex flex-wrap items-center gap-1">{v.project}: <VBadge s={v.status} /></span>)}{!c.verifications.length && "Not checked"}</div>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
