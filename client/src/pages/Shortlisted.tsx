import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { concernsOf, facts, name, reasonsOf } from "../components/insights";
import { Empty, fmtDate, Skeleton, toast, useAsync, VerdictPill } from "../components/ui";
import type { ShortlistedItem } from "../types";

/** Everyone the recruiter marked "Shortlist", across all screenings, grouped by the role they were picked for. */
export default function Shortlisted() {
  const { data, setData, error, reload } = useAsync(() => api.shortlisted(), []);
  const [role, setRole] = useState("all");
  const [q, setQ] = useState("");

  // Group by role title, best match first inside each group.
  const groups = useMemo(() => {
    const m = new Map<string, ShortlistedItem[]>();
    for (const it of data ?? []) {
      if (role !== "all" && it.role !== role) continue;
      if (q && !name(it.candidate).toLowerCase().includes(q.toLowerCase())) continue;
      m.set(it.role, [...(m.get(it.role) ?? []), it]);
    }
    return [...m.entries()].map(([r, items]) => [r, items.sort((a, b) => b.candidate.total - a.candidate.total)] as const);
  }, [data, role, q]);
  const roles = [...new Set((data ?? []).map((d) => d.role))];

  const remove = async (it: ShortlistedItem) => {
    await api.decide(it.runId, it.candidate.id, null);
    setData((d) => d?.filter((x) => !(x.runId === it.runId && x.candidate.id === it.candidate.id)) ?? null);
    toast(`${name(it.candidate)} removed from the shortlist`, {
      undo: async () => { await api.decide(it.runId, it.candidate.id, "shortlist"); reload(); },
    });
  };

  return (
    <div className="rise">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[34px] font-semibold tracking-tight">Shortlisted</h1>
          <p className="text-muted">The people you chose to move forward, across every screening.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" aria-label="Search by name" className="field w-52" />
          {roles.length > 1 && (
            <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role" className="field w-56">
              <option value="all">All roles</option>
              {roles.map((r) => <option key={r}>{r}</option>)}
            </select>
          )}
          {!!data?.length && <a href={api.shortlistedCsvUrl()} className="btn btn-ghost">Download spreadsheet ↓</a>}
        </div>
      </div>

      {error && <Empty icon="!" title="Couldn't load the shortlist" text={error}><button className="btn btn-ghost" onClick={reload}>Try again</button></Empty>}
      {!data && !error && <div className="grid gap-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}
      {data && data.length === 0 && (
        <section className="glass p-6">
          <Empty title="No one shortlisted yet" text="Open a candidate and press “Invite to interview”. They will appear here, grouped by role.">
            <Link to="/screenings" className="btn btn-dark">Go to screenings</Link>
          </Empty>
        </section>
      )}
      {data && data.length > 0 && groups.length === 0 && <section className="glass p-6"><Empty title="No matches" text="Try a different name or role." /></section>}

      <div className="grid gap-6">
        {groups.map(([title, items]) => (
          <section key={title}>
            <div className="mb-2 flex items-baseline gap-2">
              <h2 className="text-xl font-semibold">{title}</h2>
              <span className="chip bg-white/80 text-slate-600 ring-1 ring-line">{items.length} shortlisted</span>
            </div>
            <div className="grid gap-3">
              {items.map((it) => <Row key={it.runId + it.candidate.id} it={it} onRemove={() => remove(it)} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function Row({ it, onRemove }: { it: ShortlistedItem; onRemove: () => void }) {
  const c = it.candidate;
  const why = reasonsOf(c).slice(0, 2);
  const watch = concernsOf(c).slice(0, 1);
  return (
    <article className="glass p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/runs/${it.runId}/candidates/${c.id}`} className="text-lg font-semibold hover:text-brand">{name(c)}</Link>
            <VerdictPill c={c} />
          </div>
          {facts(c) && <p className="mt-1 text-sm text-muted">{facts(c)}</p>}
        </div>
        <div className="text-right">
          <div className="text-2xl font-semibold">{Math.round(c.total)}<span className="text-sm font-normal text-muted">/100</span></div>
          <div className="text-xs text-muted">{c.rank ? `#${c.rank} of ${it.applicants} · ` : ""}{fmtDate(it.date)}</div>
        </div>
      </div>
      {c.oneLiner && <p className="mt-3 text-sm">{c.oneLiner}</p>}
      <div className="mt-3 grid gap-x-6 gap-y-1 text-sm md:grid-cols-2">
        <ul className="grid gap-1">{why.map((p, i) => <li key={i} className="flex gap-2"><span className="text-emerald-600">✓</span>{p.text}</li>)}</ul>
        <ul className="grid gap-1">{watch.map((p, i) => <li key={i} className="flex gap-2"><span className="text-amber-600">!</span>{p.text}</li>)}</ul>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <Link to={`/runs/${it.runId}/candidates/${c.id}`} className="btn btn-dark">See full report →</Link>
        <Link to={`/runs/${it.runId}`} className="link">Open the screening</Link>
        <button onClick={onRemove} className="ml-auto text-muted hover:text-red-600">Remove from shortlist</button>
      </div>
    </article>
  );
}
