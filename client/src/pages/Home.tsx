import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { Ring, Spinner, StatusChip, useAsync } from "../components/ui";
import type { Posting } from "../types";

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
  const nav = useNavigate();
  const pick = useRef<HTMLInputElement>(null);

  const loadDemo = async () => {
    const d = await api.demoInfo();
    setTitle(d.title); setJd(d.jd); setN(3); setFiles([]); setDemoNames(d.resumes);
  };
  const addFiles = (list: FileList | null) => {
    if (!list) return;
    setDemoNames([]);
    setFiles((f) => [...f, ...Array.from(list)]);
  };
  const start = async () => {
    setErr(""); setBusy(true);
    try {
      if (demoNames.length && !files.length) {
        const { id } = await api.startDemo();
        return nav(`/runs/${id}`);
      }
      const fd = new FormData();
      fd.set("title", title); fd.set("jd", jd); fd.set("n", String(n));
      files.forEach((f) => fd.append("resumes", f));
      const { id } = await api.create(fd);
      nav(`/runs/${id}`);
    } catch (e) {
      setErr((e as Error).message); setBusy(false);
    }
  };
  const chips = demoNames.length ? demoNames.map((name) => ({ name, rm: undefined as undefined | (() => void) })) : files.map((f, i) => ({ name: f.name, rm: () => setFiles(files.filter((_, j) => j !== i)) }));

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold">Recruitment Dashboard</h1>
          <p className="text-muted">Screen resumes, verify candidate claims, and publish role briefs in one place.</p>
        </div>
        {runs.data?.[0] && <Link to={`/runs/${runs.data[0].id}`} className="btn btn-ghost">Latest results</Link>}
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Stat label="Screenings run" value={stats.data?.screenings} note={`${runs.data?.filter((r) => r.status === "processing").length ?? 0} in progress`} />
        <Stat label="Resumes analysed" value={stats.data?.resumes} note={`${stats.data?.linksCheckedPct ?? 0}% links checked`} />
        <div className="card flex items-center justify-between p-6">
          <div>
            <div className="text-sm text-muted">Candidates shortlisted</div>
            <div className="mt-3 text-4xl font-semibold">{stats.data?.shortlisted ?? "–"}</div>
          </div>
          <Ring value={stats.data?.shortlistRate ?? 0} size={56} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card min-w-0 p-6">
          <div className="mb-5 flex items-center justify-between">
            <div className="inline-flex rounded-full border border-line bg-canvas p-1">
              {(["screen", "post"] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)} className={`rounded-full px-5 py-2 text-sm font-medium ${tab === t ? "bg-ink text-white" : "text-muted"}`}>
                  {t === "screen" ? "New screening" : "Job posting"}
                </button>
              ))}
            </div>
            <button onClick={loadDemo} className="text-sm font-medium text-brand hover:underline">⚡ Load demo data</button>
          </div>

          <label className="mb-1 block text-xs font-medium">Job role title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Senior Frontend Developer" className="mb-4 w-full rounded-xl border border-line bg-canvas px-4 py-3 outline-none focus:border-brand" />
          <label className="mb-1 block text-xs font-medium">Job description</label>
          <textarea value={jd} onChange={(e) => setJd(e.target.value)} rows={6} placeholder="Paste the job description here…" className="mb-4 w-full resize-y rounded-xl border border-line bg-canvas px-4 py-3 outline-none focus:border-brand" />

          {tab === "screen" ? (
            <>
              <div className="mb-4 flex items-center justify-between rounded-xl border border-line bg-canvas px-4 py-3">
                <div>
                  <div className="text-sm font-semibold">How many candidates to pick</div>
                  <div className="text-sm text-muted">AI ranks all resumes and highlights the top shortlist.</div>
                </div>
                <div className="flex items-center gap-4 rounded-full border border-line bg-white px-3 py-1.5">
                  <button onClick={() => setN(Math.max(1, n - 1))} className="px-1 text-lg">−</button>
                  <span className="w-5 text-center font-medium">{n}</span>
                  <button onClick={() => setN(Math.min(20, n + 1))} className="px-1 text-lg">+</button>
                </div>
              </div>
              <div
                onClick={() => pick.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
                className="mb-3 cursor-pointer rounded-2xl border-2 border-dashed border-slate-300 py-8 text-center hover:border-brand"
              >
                <div className="mx-auto mb-2 grid size-10 place-items-center rounded-full bg-brand-soft text-brand">↑</div>
                <div className="font-medium">Drop candidate resumes here, or click to browse</div>
                <div className="text-sm text-muted">PDF, DOCX or TXT, up to 25 MB each</div>
                <input ref={pick} type="file" multiple accept=".pdf,.docx,.txt,.md" hidden onChange={(e) => addFiles(e.target.files)} />
              </div>
              <div className="mb-4 flex flex-wrap gap-2">
                {chips.map((c) => (
                  <span key={c.name} className="chip items-center gap-2 bg-brand-soft/60 px-3 py-1.5 text-ink">
                    ▤ {c.name}
                    {c.rm && <button onClick={c.rm} className="text-muted">×</button>}
                  </span>
                ))}
              </div>
              {err && <p className="mb-3 text-sm text-red-600">{err}</p>}
              <div className="flex justify-end">
                <button onClick={start} disabled={busy || (!files.length && !demoNames.length)} className="btn btn-dark px-6 py-3">
                  {busy ? <Spinner /> : "✦"} Start screening
                </button>
              </div>
            </>
          ) : (
            <PostingPanel title={title} jd={jd} />
          )}
        </div>

        <div className="flex flex-col gap-6">
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xl font-semibold">Recent screenings</h2>
              <Link to="/screenings" className="text-sm text-brand">View all</Link>
            </div>
            <div className="flex flex-col gap-3">
              {runs.data?.slice(0, 4).map((r) => (
                <Link key={r.id} to={`/runs/${r.id}`} className="rounded-2xl border border-line bg-canvas p-3 hover:border-brand">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold leading-tight">{r.title}</span>
                    <StatusChip status={r.status === "done" ? "done" : r.status} />
                  </div>
                  <div className="mt-2 flex justify-between text-sm text-muted">
                    <span>{new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
                    <span>{r.status === "done" ? `Shortlisted ${r.shortlisted} · ` : ""}{r.resumes} resumes</span>
                  </div>
                </Link>
              ))}
              {runs.data?.length === 0 && <p className="text-sm text-muted">No screenings yet. Click “Load demo data” to try one.</p>}
            </div>
          </div>
          <Assistant jd={jd} />
        </div>
      </div>
    </div>
  );
}

const Stat = ({ label, value, note }: { label: string; value?: number; note: string }) => (
  <div className="card p-6">
    <div className="text-sm text-muted">{label}</div>
    <div className="mt-3 flex items-end justify-between">
      <span className="text-4xl font-semibold">{value ?? "–"}</span>
      <span className="text-sm text-muted">{note}</span>
    </div>
  </div>
);

export function Assistant({ jd, runId }: { jd: string; runId?: string }) {
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    if (!q.trim()) return;
    setBusy(true);
    try { setA((await api.ask(q, jd, runId)).answer); } catch (e) { setA((e as Error).message); }
    setBusy(false);
  };
  return (
    <div className="rounded-3xl bg-night p-6 text-white">
      <div className="mb-4 text-xs text-indigo-200">{runId ? "AI Screening Assistant" : "Live Assistant"}</div>
      <h3 className="text-xl font-semibold">What can I help you with?</h3>
      <p className="mt-2 text-sm text-indigo-200">Ask me to calibrate must-have skills, tighten the JD, or explain a ranking.</p>
      {a && <div className="mt-4 max-h-56 overflow-auto whitespace-pre-wrap rounded-xl bg-white/10 p-3 text-sm">{a}</div>}
      <div className="mt-4 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()} placeholder="Ask about this role…" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-indigo-300" />
        <button onClick={ask} className="grid size-8 place-items-center rounded-full bg-brand">{busy ? <Spinner /> : "↑"}</button>
      </div>
    </div>
  );
}

function PostingPanel({ title, jd }: { title: string; jd: string }) {
  const [p, setP] = useState<Posting | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const gen = async () => {
    setBusy(true); setErr("");
    try { setP(await api.posting(title, jd)); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <div>
      <button onClick={gen} disabled={busy} className="btn btn-dark px-6 py-3">{busy ? <Spinner /> : "✦"} Generate job posting</button>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      {p && (
        <div className="mt-5 grid gap-4">
          {p.offline && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Offline mode: this is a basic reformat. Add an API key for a fully written posting.</p>}
          <div className="rounded-2xl border border-line p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Ready to publish</h3>
              <button className="btn btn-ghost" onClick={() => { void navigator.clipboard.writeText(p.markdown); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied ✓" : "Copy"}</button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-sm leading-6">{p.markdown}</pre>
          </div>
          <div className="rounded-2xl border border-line p-5">
            <h3 className="mb-3 text-lg font-semibold">Where to post it</h3>
            <ul className="grid gap-2">
              {p.platforms.map((x) => (
                <li key={x.name} className="rounded-xl bg-canvas p-3 text-sm"><span className="font-semibold">{x.name}</span> <span className="text-muted">· {x.reason}</span></li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
