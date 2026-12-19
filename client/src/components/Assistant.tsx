import { useState } from "react";
import { api } from "../api";
import { Spinner } from "./ui";

/** The glowing "Live Assistant" card. Quick-prompt chips save typing (recognition over recall). */
export default function Assistant({ jd, runId, title = "What can I help you with?" }: { jd: string; runId?: string; title?: string }) {
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const [busy, setBusy] = useState(false);
  const prompts = runId
    ? ["Why is #1 ranked above #2?", "Whose projects didn't match their code?", "Interview plan for the top pick"]
    : ["Which skills should be must-haves?", "Tighten this job description", "What red flags should I watch for?"];
  const ask = async (question = q) => {
    if (!question.trim() || busy) return;
    setQ(question); setBusy(true); setA("");
    try { setA((await api.ask(question, jd, runId)).answer); } catch (e) { setA(`Sorry, that failed: ${(e as Error).message}`); }
    setBusy(false);
  };
  return (
    <section className="night p-6" aria-label="Live assistant">
      <div className="flex items-center justify-between text-sm text-indigo-200"><span>{runId ? "Screening Assistant" : "Live Assistant"}</span><span className="chip bg-white/10 text-indigo-100">AI</span></div>
      <div className="mt-5 flex flex-col items-center text-center">
        <div className="bot" aria-hidden />
        <h3 className="mt-5 text-xl font-semibold">{title}</h3>
        {!jd && !runId && <p className="mt-1 text-xs text-indigo-300">Tip: paste a job description first so I can give specific advice.</p>}
      </div>
      {(a || busy) && (
        <div className="rise mt-4 max-h-64 overflow-auto whitespace-pre-wrap rounded-2xl bg-white/10 p-4 text-sm leading-6 text-indigo-50">
          {busy ? <span className="flex items-center gap-2"><Spinner light /> Thinking…</span> : a}
        </div>
      )}
      <div className="night-input mt-4 p-3">
        <div className="flex items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()} aria-label="Ask the assistant"
            placeholder={runId ? "Ask about these candidates…" : "Ask about this role…"} className="min-w-0 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-indigo-300" />
          <button onClick={() => ask()} disabled={busy || !q.trim()} aria-label="Send" className="grid size-8 shrink-0 place-items-center rounded-full bg-brand shadow-lg shadow-indigo-500/40 transition disabled:opacity-40">↑</button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {prompts.map((p) => <button key={p} onClick={() => ask(p)} className="chip bg-white/10 text-indigo-100 transition hover:bg-white/20">✦ {p}</button>)}
        </div>
      </div>
    </section>
  );
}
