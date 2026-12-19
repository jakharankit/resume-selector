// Lets the recruiter see and change the requirements before any resume is scored.
// Optional: if they skip it, the server builds the same requirements from the job description.
import { useState } from "react";
import { api } from "../api";
import type { Rubric } from "../types";
import { Info, Spinner, toast } from "./ui";

const LEVELS = [
  { w: 2, label: "Nice to have" },
  { w: 3, label: "Important" },
  { w: 4, label: "Very important" },
  { w: 5, label: "Critical" },
];

export default function RubricEditor({ jd, rubric, setRubric }: { jd: string; rubric: Rubric | null; setRubric: (r: Rubric | null) => void }) {
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (jd.trim().length < 40) return toast("Paste the job description first", { tone: "error" });
    setBusy(true);
    try { setRubric(await api.rubric(jd)); } catch (e) { toast((e as Error).message, { tone: "error" }); } finally { setBusy(false); }
  };
  const edit = (i: number, patch: Partial<Rubric["criteria"][number]>) =>
    rubric && setRubric({ criteria: rubric.criteria.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const remove = (i: number) => {
    if (!rubric) return;
    const gone = rubric.criteria[i];
    setRubric({ criteria: rubric.criteria.filter((_, j) => j !== i) });
    toast(`Removed “${gone.name}”`, { undo: () => setRubric({ criteria: [...rubric.criteria] }) });
  };
  const add = () =>
    rubric && rubric.criteria.length < 8 &&
    setRubric({ criteria: [...rubric.criteria, { id: `custom-${Date.now()}`, name: "", description: "", weight: 3, mustHave: false, keywords: [] }] });

  if (!rubric)
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/60 px-4 py-3 ring-1 ring-line">
        <span className="text-sm text-muted">We'll turn the job description into requirements automatically. Want to check them first?</span>
        <button onClick={load} disabled={busy} className="btn btn-ghost">{busy ? <Spinner /> : "✎"} {busy ? "Reading the job description…" : "Review requirements"}</button>
      </div>
    );

  return (
    <div className="rounded-2xl bg-white/60 p-4 ring-1 ring-line">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-semibold">Requirements every resume is judged on <Info text="Rename, re-weight or remove any of them. 'Must have' means a clear miss keeps the person off the recommended list; 'not stated' never counts as a miss." /></span>
        <button onClick={() => setRubric(null)} className="text-sm text-muted hover:text-ink">Use automatic</button>
      </div>
      <ul className="grid gap-2">
        {rubric.criteria.map((c, i) => (
          <li key={c.id} className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_150px_auto_auto]">
            <input value={c.name} onChange={(e) => edit(i, { name: e.target.value, description: e.target.value })} placeholder="e.g. 3+ years of React" aria-label="Requirement" className="field py-2 text-sm" />
            <select value={Math.max(2, c.weight)} onChange={(e) => edit(i, { weight: Number(e.target.value) })} aria-label="Importance" className="field py-2 text-sm">
              {LEVELS.map((l) => <option key={l.w} value={l.w}>{l.label}</option>)}
            </select>
            <label className="flex items-center gap-1.5 text-sm whitespace-nowrap"><input type="checkbox" checked={c.mustHave} onChange={(e) => edit(i, { mustHave: e.target.checked })} className="size-4 accent-brand" /> Must have</label>
            <button onClick={() => remove(i)} aria-label={`Remove ${c.name}`} className="grid size-8 place-items-center rounded-full text-muted hover:bg-red-50 hover:text-red-600">×</button>
          </li>
        ))}
      </ul>
      {rubric.criteria.length < 8 && <button onClick={add} className="link mt-3 text-sm">＋ Add a requirement</button>}
    </div>
  );
}
