import { useState } from "react";
import { api } from "../api";
import type { Posting } from "../types";
import { Spinner, toast } from "./ui";

/** JD → ready-to-publish posting + where to post it. */
export default function PostingPanel({ title, jd }: { title: string; jd: string }) {
  const [p, setP] = useState<Posting | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const tooShort = jd.trim().length < 40;
  const gen = async () => {
    setBusy(true); setErr("");
    try { setP(await api.posting(title, jd)); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const copy = async () => { await navigator.clipboard.writeText(p!.markdown); toast("Posting copied to clipboard"); };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={gen} disabled={busy || tooShort} className="btn btn-dark px-6 py-3">{busy ? <Spinner light /> : "✦"} {p ? "Regenerate" : "Generate job posting"}</button>
        <span className="text-sm text-muted">{tooShort ? "Paste a job description above (a few sentences) to enable this." : "Takes a few seconds. Nothing is published until you copy it."}</span>
      </div>
      {err && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{err} <button className="underline" onClick={gen}>Try again</button></p>}
      {busy && !p && <div className="mt-5 grid gap-3"><div className="skeleton h-6 w-1/2" /><div className="skeleton h-24" /><div className="skeleton h-24" /></div>}
      {p && (
        <div className="rise mt-5 grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
          <div className="rounded-3xl border border-line bg-white p-6">
            {p.offline && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Offline mode: a basic reformat. Add an AI key for a fully written posting.</p>}
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="chip bg-emerald-50 text-emerald-700">Ready to publish</span>
              <button className="btn btn-ghost" onClick={copy}>⧉ Copy as Markdown</button>
            </div>
            <h3 className="text-2xl font-semibold">{p.title}</h3>
            <p className="mt-2 text-muted">{p.summary}</p>
            {[["What you will do", p.responsibilities], ["What we are looking for", p.requirements], ["Nice to have", p.niceToHave], ["What we offer", p.benefits]].map(([h, list]) =>
              (list as string[]).length ? (
                <div key={h as string} className="mt-5">
                  <h4 className="mb-2 font-semibold">{h as string}</h4>
                  <ul className="grid gap-1.5 text-sm">{(list as string[]).map((x) => <li key={x} className="flex gap-2"><span className="text-brand">•</span>{x}</li>)}</ul>
                </div>
              ) : null,
            )}
          </div>
          <div className="rounded-3xl border border-line bg-white p-5">
            <h4 className="mb-3 font-semibold">Where to post it</h4>
            <ol className="grid gap-2">
              {p.platforms.map((x, i) => (
                <li key={x.name} className="rounded-2xl bg-canvas/70 p-3 text-sm">
                  <div className="font-semibold"><span className="mr-2 text-brand">{i + 1}</span>{x.name}</div>
                  <div className="mt-0.5 text-muted">{x.reason}</div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
