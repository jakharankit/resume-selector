import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api";
import { ConfirmHost, Info, Toaster, useAsync } from "./ui";

const NAV = [
  { to: "/", label: "Dashboard", icon: "▦" },
  { to: "/screenings", label: "Screenings", icon: "☰" },
  { to: "/posting", label: "Job posting", icon: "✎" },
];

export default function Layout() {
  const { data: health } = useAsync(() => api.health(), []);
  const nav = useNavigate();
  const loc = useLocation();
  const newScreening = () => {
    if (loc.pathname !== "/") nav("/#new");
    setTimeout(() => document.getElementById("new")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-white/60 bg-white/55 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 md:flex-nowrap md:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="HireLens home">
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#6b6cf0] to-[#3525cd] text-white shadow-lg shadow-indigo-500/30">◎</span>
            <span className="text-lg font-semibold tracking-tight">HireLens</span>
          </Link>
          <nav className="order-last flex w-full gap-1 overflow-x-auto rounded-full p-1 md:order-none md:mx-auto md:w-auto" aria-label="Main">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === "/"}
                className={({ isActive }) => `flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${isActive ? "bg-ink text-white shadow-md shadow-ink/20" : "text-slate-600 hover:bg-white/80"}`}>
                <span aria-hidden>{n.icon}</span>{n.label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            <span className={`chip gap-1.5 bg-white/80 px-3 py-1.5 ring-1 ring-line ${health?.offline ? "text-amber-700" : "text-slate-600"}`}>
              <span className={`size-2 rounded-full ${!health ? "bg-slate-300" : health.offline ? "bg-amber-500" : "bg-emerald-500"}`} />
              {health ? (health.offline ? "Offline mode" : health.provider.replace(/^(\w+) · /, "$1 · ")) : "Connecting…"}
              {health?.offline && <Info text="No AI key found, so scores use simple keyword matching. Add GEMINI_API_KEY to server/.env and restart the server for full AI scoring." />}
            </span>
          </div>
          <button onClick={newScreening} className="btn btn-dark ml-auto shrink-0 md:ml-0">＋ <span className="hidden sm:inline">New screening</span><span className="sm:hidden">New</span></button>
        </div>
      </header>
      <main className="mx-auto max-w-[1280px] px-5 py-8 md:px-8"><Outlet /></main>
      <footer className="mx-auto max-w-[1280px] px-8 pb-8 text-xs text-muted">HireLens recommends; the recruiter decides. Resume files are parsed to text and the files are not kept.</footer>
      <Toaster />
      <ConfirmHost />
    </div>
  );
}
