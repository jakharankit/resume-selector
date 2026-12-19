import { Link } from "react-router-dom";
import { api } from "../api";
import { StatusChip, useAsync } from "../components/ui";

export default function Screenings() {
  const { data, setData } = useAsync(() => api.runs(), []);
  return (
    <div className="mx-auto max-w-[900px]">
      <h1 className="mb-6 text-[28px] font-semibold">Screenings</h1>
      <div className="flex flex-col gap-3">
        {data?.map((r) => (
          <div key={r.id} className="card flex items-center justify-between gap-3 p-4">
            <Link to={`/runs/${r.id}`} className="min-w-0 flex-1">
              <div className="font-semibold">{r.title}</div>
              <div className="text-sm text-muted">{new Date(r.createdAt).toLocaleString()} · {r.resumes} resumes · shortlisted {r.shortlisted}</div>
            </Link>
            <StatusChip status={r.status} />
            <button className="btn btn-ghost" onClick={async () => { if (confirm("Delete this run and its parsed resume text?")) { await api.remove(r.id); setData((d) => d?.filter((x) => x.id !== r.id) ?? null); } }}>Delete</button>
          </div>
        ))}
        {data?.length === 0 && <p className="text-muted">Nothing here yet.</p>}
      </div>
    </div>
  );
}
