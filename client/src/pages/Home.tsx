import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api";
import Assistant from "../components/Assistant";
import PostingPanel from "../components/PostingPanel";
import RubricEditor from "../components/RubricEditor";
import type { Rubric } from "../types";
import { Bars, CardHead, Delta, Empty, fmtDate, Gauge, Info, Ring, Skeleton, Spinner, StatusChip, toast, useAsync } from "../components/ui";

const MAX_MB = 25;
const OK_EXT = /\.(pdf|docx|txt|md)$/i;

export default function Home() {
  const [tab, setTab] = useState<"screen" | "post">("screen");
  const stats = useAsync(() => api.stats(), []);
  const runs = useAsync(() => api.runs(), []);
  const [title, setTitle] = useState("");
  const [jd, setJd] = useState("");
  const [n, setN] = useState(3);
  const [files, setFiles] = useState<File[]>([]);
  const [demoNames, setDemoNames] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [touched, setTouched] = useState(false);
  const [drag, setDrag] = useState(false);
  const [blind, setBlind] = useState(true);
  const [rubric, setRubric] = useState<Rubric | null>(null);
  const nav = useNavigate();
  const loc = useLocation();
  const pick = useRef<HTMLInputElement>(null);

  useEffect(() => { if (loc.hash === "#new") document.getElementById("new")?.scrollIntoView({ behavior: "smooth" }); }, [loc.hash]);

  const loadDemo = async () => {
    try {
      const d = await api.demoInfo();
      setTitle(d.title); setJd(d.jd); setN(3); setFiles([]); setDemoNames(d.resumes); setRubric(null); setTab("screen");
      toast(`Demo loaded: ${d.resumes.length} sample resumes (all fictional)`);
    } catch { toast("Could not reach the server. Is it running?", { tone: "error" }); }
  };

  // Error prevention: reject wrong types, huge files and duplicates up front, and say why.
  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list);
    const bad = incoming.filter((f) => !OK_EXT.test(f.name));
    const big = incoming.filter((f) => OK_EXT.test(f.name) && f.size > MAX_MB * 1024 * 1024);
    const fresh = incoming.filter((f) => OK_EXT.test(f.name) && f.size <= MAX_MB * 1024 * 1024 && !files.some((x) => x.name === f.name && x.size === f.size));
    if (bad.length) toast(`Skipped ${bad.length} file(s): only PDF, DOCX or TXT`, { tone: "error" });
    if (big.length) toast(`Skipped ${big.length} file(s) over ${MAX_MB} MB`, { tone: "error" });
    setDemoNames([]);
    setFiles((f) => [...f, ...fresh]);
  };
  const removeFile = (i: number) => {
    const f = files[i];
    setFiles(files.filter((_, j) => j !== i));
    toast(`Removed ${f.name}`, { undo: () => setFiles((x) => [...x.slice(0, i), f, ...x.slice(i)]) });
  };

  const usingDemo = demoNames.length > 0 && files.length === 0;
  const problems = {
    title: !title.trim() ? "Add a role title so you can find this screening later." : "",
    jd: jd.trim().length < 40 ? "Paste the job description (at least a few sentences)." : "",
    files: !files.length && !usingDemo ? "Add at least one resume." : "",
  };
  const ready = !problems.title && !problems.jd && !problems.files;
  // Drop requirement rows the recruiter left empty.
  const cleanRubric = () => (rubric ? { criteria: rubric.criteria.filter((c) => c.name.trim()) } : null);

  const start = async () => {
    setTouched(true);
    if (!ready || busy) return;
    setErr(""); setBusy(true);
    try {
      if (usingDemo) {
        const { id } = await api.startDemo({ blind, rubric: cleanRubric() });
        return nav(`/runs/${id}`);
      }
      const fd = new FormData();
      fd.set("title", title); fd.set("jd", jd); fd.set("n", String(n)); fd.set("blind", String(blind));
      const r = cleanRubric();
      if (r) fd.set("rubric", JSON.stringify(r));
      files.forEach((f) => fd.append("resumes", f));
      const { id } = await api.create(fd);
      nav(`/runs/${id}`);
    } catch (e) {
      setErr((e as Error).message); setBusy(false);
    }
  };
  const clear = () => { setTitle(""); setJd(""); setFiles([]); setDemoNames([]); setRubric(null); setTouched(false); setErr(""); };

  const s = stats.data;
  const chips = usingDemo ? demoNames.map((name) => ({ name, rm: undefined as undefined | (() => void) })) : files.map((f, i) => ({ name: f.name, rm: () => removeFile(i) }));

  return (
    <div className="rise">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[34px] font-semibold tracking-tight">Dashboard</h1>
          <p className="text-muted">Your hiring pipeline at a glance</p>
        </div>
        {runs.data?.[0] && <Link to={`/runs/${runs.data[0].id}`} className="btn btn-ghost">Latest results ↗</Link>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="grid gap-6 md:grid-cols-2">
            <section className="glass p-6">
              <CardHead title="Total candidates" to="/screenings" />
              {!s ? <Skeleton className="h-40" /> : (
                <>
                  <div className="mb-4 flex items-center gap-2"><span className="text-5xl font-semibold tracking-tight">{s.resumes}</span>{s.screeningsThisWeek > 0 && <Delta value={s.screeningsThisWeek} suffix=" runs this week" />}</div>
                  <Bars items={[
                    { label: "Shortlisted", value: s.shortlisted, color: "linear-gradient(180deg,#6b6cf0,#4f46e5)" },
                    { label: "Not shortlisted", value: s.notShortlisted, color: "#b9b8f7" },
                    { label: "Needs review", value: s.needsReview, color: "#ffffff" },
                  ]} />
                </>
              )}
            </section>
            <section className="glass p-6">
              <CardHead title="Avg shortlist score" to={runs.data?.[0] ? `/runs/${runs.data[0].id}` : undefined} action="View more">
                <Info text="Average total score of the shortlisted candidates in your latest finished screening. The chip compares it with the screening before." />
              </CardHead>
              {!s ? <Skeleton className="h-40" /> : (
                <>
                  <div className="flex items-center gap-2"><span className="text-5xl font-semibold tracking-tight">{s.avgShortlistScore}%</span><Delta value={s.avgShortlistDelta} suffix="%" /></div>
                  <div className="mt-1 flex justify-center"><Gauge value={s.avgShortlistScore} size={250} /></div>
                </>
              )}
            </section>
          </div>

          <section id="new" className="glass scroll-mt-24 p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div role="tablist" className="inline-flex rounded-full bg-slate-100/80 p-1 ring-1 ring-line">
                {(["screen", "post"] as const).map((t) => (
                  <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-full px-5 py-2 text-sm font-medium transition ${tab === t ? "bg-ink text-white shadow" : "text-slate-600 hover:text-ink"}`}>
                    {t === "screen" ? "New screening" : "Job posting"}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-4">
                {(title || jd || files.length > 0 || demoNames.length > 0) && <button onClick={clear} className="text-sm text-muted hover:text-ink">Clear form</button>}
                <button onClick={loadDemo} className="link">⚡ Load demo data</button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-[1fr_auto]">
              <div>
                <label htmlFor="title" className="mb-1.5 block text-sm font-medium">Job role title</label>
                <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Senior Frontend Developer" className="field" aria-invalid={touched && !!problems.title} />
                {touched && problems.title && <p className="mt-1 text-xs text-red-600">{problems.title}</p>}
              </div>
              {tab === "screen" && (
                <div>
                  <span className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">Shortlist size <Info text="How many candidates you want to end up with. Everyone is still ranked; you can change this later on the results page." /></span>
                  <div className="flex items-center gap-3 rounded-2xl border border-line bg-white px-3 py-2">
                    <button onClick={() => setN(Math.max(1, n - 1))} aria-label="Fewer" className="grid size-8 place-items-center rounded-full hover:bg-slate-100">−</button>
                    <span className="w-6 text-center text-lg font-semibold" aria-live="polite">{n}</span>
                    <button onClick={() => setN(Math.min(20, n + 1))} aria-label="More" className="grid size-8 place-items-center rounded-full hover:bg-slate-100">+</button>
                  </div>
                </div>
              )}
            </div>
            <label htmlFor="jd" className="mb-1.5 mt-4 flex items-center justify-between text-sm font-medium">
              Job description <span className="font-normal text-muted">{jd.length > 0 && `${jd.trim().split(/\s+/).length} words`}</span>
            </label>
            <textarea id="jd" value={jd} onChange={(e) => { setJd(e.target.value); if (rubric) setRubric(null); }} rows={5} placeholder="Paste the job description. Say what is a must-have (e.g. 'Must have 4+ years of React') so the rubric gets it right." className="field resize-y" aria-invalid={touched && !!problems.jd} />
            {touched && problems.jd && <p className="mt-1 text-xs text-red-600">{problems.jd}</p>}

            {tab === "screen" ? (
              <div className="mt-5">
                <div
                  role="button" tabIndex={0} aria-label="Add resumes"
                  onClick={() => pick.current?.click()} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && pick.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
                  onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
                  className={`focus-ring cursor-pointer rounded-3xl border-2 border-dashed py-8 text-center transition ${drag ? "border-brand bg-brand-soft/60" : touched && problems.files ? "border-red-300 bg-red-50/40" : "border-slate-300 hover:border-brand hover:bg-white/60"}`}
                >
                  <div className="mx-auto mb-2 grid size-11 place-items-center rounded-2xl bg-brand-soft text-lg text-brand">⇪</div>
                  <div className="font-medium">{drag ? "Drop to add" : "Drop resumes here, or click to browse"}</div>
                  <div className="text-sm text-muted">PDF, DOCX or TXT · up to {MAX_MB} MB each · scanned images can't be read</div>
                  <input ref={pick} type="file" multiple accept=".pdf,.docx,.txt,.md" hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
                </div>
                {touched && problems.files && <p className="mt-1 text-xs text-red-600">{problems.files}</p>}
                {chips.length > 0 && (
                  <div className="mt-3">
                    <div className="mb-2 text-xs text-muted">{chips.length} resume{chips.length > 1 ? "s" : ""} {usingDemo ? "from the demo set" : "ready"}</div>
                    <div className="flex flex-wrap gap-2">
                      {chips.map((c) => (
                        <span key={c.name} className="chip gap-2 bg-white px-3 py-1.5 text-ink ring-1 ring-line">
                          <span className="text-brand">▤</span>{c.name}
                          {c.rm && <button onClick={c.rm} aria-label={`Remove ${c.name}`} className="text-muted hover:text-red-600">×</button>}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-5 grid gap-3">
                  <RubricEditor jd={jd} rubric={rubric} setRubric={setRubric} />
                  <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white/60 px-4 py-3 ring-1 ring-line">
                    <input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} className="mt-0.5 size-4 accent-brand" />
                    <span className="text-sm"><b className="font-medium">Blind screening</b> <span className="text-muted">— the AI never sees names, email, phone, gender, age or college, so it judges skills only. You still see the names.</span></span>
                  </label>
                </div>
                {err && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
                <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
                  <span className="text-xs text-muted">Each resume is scored separately and every score quotes the resume.</span>
                  <button onClick={start} disabled={busy} className="btn btn-dark px-6 py-3">{busy ? <Spinner light /> : "✦"} {busy ? "Starting…" : "Start screening"}</button>
                </div>
              </div>
            ) : (
              <div className="mt-5"><PostingPanel title={title} jd={jd} /></div>
            )}
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          <Assistant jd={jd} title={title} onUseJd={(t, text) => {
            if (t && !title.trim()) setTitle(t);
            setJd(text); setRubric(null); setTab("screen");
            document.getElementById("jd")?.scrollIntoView({ behavior: "smooth", block: "center" });
          }} />
          <section className="glass p-6">
            <CardHead title="Recent screenings" to="/screenings" />
            {!runs.data ? <div className="grid gap-3"><Skeleton className="h-16" /><Skeleton className="h-16" /></div> : runs.data.length === 0 ? (
              <Empty title="No screenings yet" text="Load the demo data to see how it works in under a minute."><button onClick={loadDemo} className="btn btn-ghost">⚡ Load demo data</button></Empty>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {runs.data.slice(0, 5).map((r) => (
                  <li key={r.id}>
                    <Link to={`/runs/${r.id}`} className="flex items-center gap-3 rounded-2xl px-2 py-3 transition hover:bg-white/70">
                      <Ring value={r.resumes ? Math.round((r.shortlisted / r.resumes) * 100) : 0} size={42} stroke={3.5} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{r.title}</div>
                        <div className="text-xs text-muted">{fmtDate(r.createdAt)} · {r.shortlisted}/{r.resumes} shortlisted</div>
                      </div>
                      <StatusChip status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {s && s.contradicted > 0 && (
            <section className="glass p-5 text-sm">
              <div className="font-medium">Projects that didn't match their code</div>
              <p className="mt-1 text-muted"><b className="text-red-600">{s.contradicted}</b> candidate{s.contradicted > 1 ? "s" : ""} listed a project whose linked code doesn't use what the resume says. We could open {s.linksCheckedPct}% of the links we tried.</p>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
