import { NavLink, Outlet } from "react-router-dom";
import { api } from "../api";
import { useAsync } from "./ui";

const link = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-medium ${isActive ? "bg-ink text-white" : "text-muted hover:bg-slate-100"}`;

export default function Layout() {
  const { data: health } = useAsync(() => api.health(), []);
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-white px-5 py-6 md:flex">
        <div className="mb-8 flex items-center gap-3 px-1">
          <div className="grid size-9 place-items-center rounded-xl bg-brand text-white">⌕</div>
          <span className="text-xl font-semibold">HireLens</span>
        </div>
        <nav className="flex flex-col gap-1">
          <NavLink to="/" end className={link}>⌂ Home</NavLink>
          <NavLink to="/screenings" className={link}>▤ Screenings</NavLink>
        </nav>
        <div className="mt-auto rounded-2xl bg-canvas p-3 text-xs text-muted">
          <div className="mb-1 font-medium text-ink">AI engine</div>
          {health ? health.provider : "…"}
          {health?.offline && <div className="mt-1 text-amber-700">Add an API key in server/.env for full AI scoring.</div>}
          <div className="mt-2">The tool recommends. You decide.</div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-5 py-7 md:px-8"><Outlet /></main>
    </div>
  );
}
