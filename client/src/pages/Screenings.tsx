import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { confirmDialog, Empty, fmtDate, Ring, Skeleton, StatusChip, toast, useAsync } from "../components/ui";

export default function Screenings() {
  const { data, setData, error, reload } = useAsync(() => api.runs(), []);
  const [q, setQ] = useState("");
  const remove = async (id: string, title: string) => {
    if (!(await confirmDialog("Delete this screening?", `"${title}" and its parsed resume text will be removed for good.`))) return;
    await api.remove(id);
    setData((d) => d?.filter((x) => x.id !== id) ?? null);
    toast("Screening deleted");
  };
  const rows = (data ?? []).filter((r) => r.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="rise">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[34px] font-semibold tracking-tight">Screenings</h1>
          <p className="text-muted">Every screening you've run, newest first.</p>
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by role" aria-label="Search screenings" className="field w-64" />
      </div>
      <section className="glass overflow-hidden p-2">
        {error && <Empty icon="!" title="Couldn't load screenings" text={error}><button className="btn btn-ghost" onClick={reload}>Try again</button></Empty>}
        {!data && !error && <div className="grid gap-2 p-4"><Skeleton className="h-14" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div>}
        {data && rows.length === 0 && <div className="p-4"><Empty title={q ? "No matching screenings" : "Nothing here yet"} text={q ? "Try a different role name." : "Start one from the dashboard."}>{!q && <Link to="/#new" className="btn btn-dark">＋ New screening</Link>}</Empty></div>}
        {rows.length > 0 && (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-muted"><th className="px-4 py-3 font-normal">Role</th><th className="px-4 py-3 font-normal">Date</th><th className="px-4 py-3 font-normal">Shortlisted</th><th className="px-4 py-3 font-normal">Status</th><th className="px-4 py-3 font-normal">Export</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line transition hover:bg-white/60">
                  <td className="px-4 py-3"><Link to={`/runs/${r.id}`} className="font-medium hover:text-brand">{r.title}</Link><div className="text-xs text-muted">{r.resumes} resumes</div></td>
                  <td className="px-4 py-3 text-muted">{fmtDate(r.createdAt)}</td>
                  <td className="px-4 py-3"><div className="flex items-center gap-2"><Ring value={r.resumes ? Math.round((r.shortlisted / r.resumes) * 100) : 0} size={38} stroke={3} />{r.shortlisted} of {r.resumes}</div></td>
                  <td className="px-4 py-3"><StatusChip status={r.status} /></td>
                  <td className="px-4 py-3">{r.status === "done" ? <a href={api.csvUrl(r.id)} className="link">CSV ↓</a> : <span className="text-muted">–</span>}</td>
                  <td className="px-4 py-3 text-right"><button className="text-muted hover:text-red-600" onClick={() => remove(r.id, r.title)} aria-label={`Delete ${r.title}`}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
