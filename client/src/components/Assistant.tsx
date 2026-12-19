import { useState } from "react";
import { api } from "../api";
import { Spinner, toast } from "./ui";

type Tool = "write" | "improve" | "questions" | "ask";
const TOOLS: { id: Tool; label: string; hint: string }[] = [
  { id: "write", label: "Write a JD", hint: "Type a job title and I'll draft the whole job description." },
  { id: "improve", label: "Improve my JD", hint: "I'll tidy the job description in the form: clear must-haves, fair wording." },
  { id: "questions", label: "Interview questions", hint: "8 questions for this role, with what a good answer sounds like." },
  { id: "ask", label: "Ask", hint: "Ask about the role or your latest screening." },
];

/**
 * The glowing assistant card. On the dashboard it is a set of tools that do real work (write or improve a
 * job description and drop it into the form, draft interview questions, answer questions about the latest
 * screening). On a results page (runId given) it only answers questions about that screening.
 */
export default function Assistant({ jd, title: roleTitle = "", runId, heading, onUseJd }: {
  jd: string; title?: string; runId?: string; heading?: string;
  onUseJd?: (title: string, jd: string) => void;
}) {
  const [tool, setTool] = useState<Tool>(runId ? "ask" : "write");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [q, setQ] = useState("");
  const [out, setOut] = useState("");
  const [busy, setBusy] = useState(false);
  const jobTitle = title || roleTitle;

  const run = async (t: Tool = tool, question = q) => {
    if (busy) return;
    if (t === "write" && !jobTitle.trim()) return toast("Type a job title first", { tone: "error" });
    if (t === "improve" && jd.trim().length < 40) return toast("Paste a job description in the form first", { tone: "error" });
    if (t === "ask" && !question.trim()) return;
    setBusy(true); setOut("");
    try {
      const r =
        t === "write" ? await api.writeJd({ title: jobTitle, notes, mode: "write" }) :
        t === "improve" ? await api.writeJd({ title: roleTitle, jd, mode: "improve" }) :
        t === "questions" ? await api.questions(jobTitle, jd) :
        { text: (await api.ask(question, jd, runId)).answer };
      setOut(r.text);
    } catch (e) { toast((e as Error).message, { tone: "error" }); }
    setBusy(false);
  };
  const copy = async () => { await navigator.clipboard.writeText(out); toast("Copied"); };
  const isJd = tool === "write" || tool === "improve";
  const prompts = runId
    ? ["Why is #1 ranked above #2?", "Whose projects didn't match their code?", "Interview plan for the top pick"]
    : ["Who is the best candidate in my latest screening?", "Which skills should be must-haves?", "What salary range is typical?"];

  return (
    <section className="night p-6" aria-label="Live assistant">
      <div className="flex items-center justify-between text-sm text-indigo-200"><span>{runId ? "Screening Assistant" : "Live Assistant"}</span><span className="chip bg-white/10 text-indigo-100">AI</span></div>
      <div className="mt-4 flex items-center gap-4">
        <div className="bot shrink-0 scale-75" aria-hidden />
        <h3 className="text-xl font-semibold leading-snug">{heading ?? (runId ? "Ask about these candidates" : "What should I do for you?")}</h3>
      </div>

      {!runId && (
        <div role="tablist" className="mt-5 grid grid-cols-2 gap-1.5">
          {TOOLS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tool === t.id} onClick={() => { setTool(t.id); setOut(""); }}
              className={`rounded-xl px-3 py-2 text-sm font-medium transition ${tool === t.id ? "bg-white text-ink" : "bg-white/10 text-indigo-100 hover:bg-white/20"}`}>{t.label}</button>
          ))}
        </div>
      )}
      {!runId && <p className="mt-3 text-xs text-indigo-300">{TOOLS.find((t) => t.id === tool)!.hint}</p>}

      <div className="night-input mt-3 grid gap-2 p-3">
        {(tool === "write" || tool === "questions") && (
          <input value={jobTitle} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && run()} aria-label="Job title"
            placeholder="Job title, e.g. Senior React Developer" className="bg-transparent px-1 py-1 text-sm outline-none placeholder:text-indigo-300" />
        )}
        {tool === "write" && (
          <input value={notes} onChange={(e) => setNotes(e.target.value)} onKeyDown={(e) => e.key === "Enter" && run()} aria-label="Extra details"
            placeholder="Optional: location, years, key skills, team…" className="border-t border-white/10 bg-transparent px-1 pt-2 text-sm outline-none placeholder:text-indigo-300" />
        )}
        {tool === "improve" && <p className="px-1 text-sm text-indigo-100">{jd.trim().length >= 40 ? `Uses the ${jd.trim().split(/\s+/).length}-word job description in the form.` : "The job description box in the form is empty."}</p>}
        {tool === "ask" && (
          <>
            <div className="flex items-center gap-2">
              <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && run()} aria-label="Ask the assistant"
                placeholder={runId ? "Ask about these candidates…" : "Ask about the role or your latest screening…"} className="min-w-0 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-indigo-300" />
              <button onClick={() => run()} disabled={busy || !q.trim()} aria-label="Send" className="grid size-8 shrink-0 place-items-center rounded-full bg-brand shadow-lg shadow-indigo-500/40 transition disabled:opacity-40">↑</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {prompts.map((p) => <button key={p} onClick={() => { setQ(p); run("ask", p); }} className="chip whitespace-normal bg-white/10 text-left text-indigo-100 transition hover:bg-white/20">✦ {p}</button>)}
            </div>
          </>
        )}
        {tool !== "ask" && (
          <button onClick={() => run()} disabled={busy} className="btn btn-brand justify-center">{busy ? <Spinner light /> : "✦"} {busy ? "Writing…" : tool === "write" ? "Write job description" : tool === "improve" ? "Improve it" : "Draft questions"}</button>
        )}
      </div>

      {busy && tool === "ask" && <div className="mt-4 flex items-center gap-2 text-sm text-indigo-100"><Spinner light /> Thinking…</div>}
      {out && (
        <div className="rise mt-4">
          {isJd ? (
            <textarea value={out} onChange={(e) => setOut(e.target.value)} rows={12} aria-label="Draft job description (editable)"
              className="w-full resize-y rounded-2xl bg-white/10 p-4 text-sm leading-6 text-indigo-50 outline-none ring-1 ring-white/15 focus:ring-white/40" />
          ) : (
            <div className="max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl bg-white/10 p-4 text-sm leading-6 text-indigo-50">{out}</div>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {isJd && onUseJd && (
              <button onClick={() => { onUseJd(jobTitle || roleTitle, out); toast("Added to the job description. Edit it there if you like."); }} className="btn btn-brand">↓ Use in my screening</button>
            )}
            <button onClick={copy} className="btn bg-white/10 text-white hover:bg-white/20">⧉ Copy</button>
            {tool !== "ask" && <button onClick={() => run()} className="btn bg-white/10 text-white hover:bg-white/20">↻ Try again</button>}
          </div>
          {isJd && <p className="mt-2 text-xs text-indigo-300">You can edit the draft right here before using it.</p>}
        </div>
      )}
    </section>
  );
}
