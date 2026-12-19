import type { Candidate, ShortlistedItem, Posting, Rubric, Run, RunListItem, Stats } from "./types";

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(BASE + path, init);
  if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? `Request failed (${r.status})`);
  return r.json() as Promise<T>;
}
const json = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const api = {
  health: () => req<{ provider: string; offline: boolean; claudeCode: "checking" | "ready" | "signed-out" | "missing"; hosted?: boolean }>("/api/health"),
  stats: () => req<Stats>("/api/stats"),
  runs: () => req<RunListItem[]>("/api/runs"),
  run: (id: string) => req<Run>(`/api/runs/${id}`),
  candidate: (id: string, cid: string) => req<{ candidate: Candidate; rubric: Rubric; title: string; total: number }>(`/api/runs/${id}/candidates/${cid}`),
  demoInfo: () => req<{ title: string; jd: string; resumes: string[] }>("/api/demo"),
  startDemo: (opts: { blind: boolean; rubric: Rubric | null }) => req<{ id: string }>("/api/runs/demo", json(opts)),
  rubric: (jd: string) => req<Rubric>("/api/rubric", json({ jd })),
  create: (form: FormData) => req<{ id: string }>("/api/runs", { method: "POST", body: form }),
  remove: (id: string) => req<{ ok: boolean }>(`/api/runs/${id}`, { method: "DELETE" }),
  decide: (id: string, cid: string, decision: "shortlist" | "reject" | null) => req(`/api/runs/${id}/candidates/${cid}/decision`, json({ decision })),
  shortlisted: () => req<ShortlistedItem[]>("/api/shortlisted"),
  shortlistedCsvUrl: `${BASE}/api/shortlisted.csv`,
  retry: (id: string) => req<{ retried: number }>(`/api/runs/${id}/retry`, { method: "POST" }),
  setSize: (id: string, n: number) => req(`/api/runs/${id}/size`, json({ n })),
  posting: (title: string, jd: string) => req<Posting>("/api/posting", json({ title, jd })),
  writeJd: (body: { title: string; notes?: string; jd?: string; mode: "write" | "improve" }) => req<{ text: string }>("/api/assistant/jd", json(body)),
  questions: (title: string, jd: string) => req<{ text: string }>("/api/assistant/questions", json({ title, jd })),
  ask: (question: string, jd: string, runId?: string) => req<{ answer: string }>("/api/assistant", json({ question, jd, runId })),
  csvUrl: (id: string) => `${BASE}/api/runs/${id}/export.csv`,
};
