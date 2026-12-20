import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api";
import { ConfirmHost, Info, Toaster, useAsync } from "./ui";

const NAV = [
  { to: "/", label: "Dashboard", icon: "▦" },
  { to: "/shortlisted", label: "Shortlisted", icon: "★" },
  { to: "/screenings", label: "Screenings", icon: "☰" },
  { to: "/posting", label: "Job posting", icon: "✎" },
];

export default function Layout() {
  const { data: health, reload } = useAsync(() => api.health(), []);
  // Re-check every 30 s so the pill turns green as soon as Claude Code is signed in.
  useEffect(() => { const t = setInterval(reload, 30_000); return () => clearInterval(t); }, [reload]);
  const nav = useNavigate();
  const loc = useLocation();
  const newScreening = () => {
    if (loc.pathname !== "/") nav("/#new");
    setTimeout(() => document.getElementById("new")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  return (
    <div className="min-h-screen">
      {health?.hosted && <div className="bg-ink px-4 py-1.5 text-center text-xs text-white">Public demo on a free AI key: you only see the screenings started in this browser. It is a demo, so please use the demo data or fake resumes, not real ones.</div>}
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
          <div className="hidden items-center gap-2 xl:flex">
            <EnginePill health={health} />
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

/** Shows which AI is doing the work. Claude Code on this computer is the default brain. */
function EnginePill({ health }: { health: Awaited<ReturnType<typeof api.health>> | null }) {
  if (!health) return <span className="chip bg-white/80 px-3 py-1.5 text-slate-500 ring-1 ring-line"><span className="size-2 rounded-full bg-slate-300" />Connecting…</span>;
  // Public demo: no Claude Code there, so just show which AI is answering.
  if (health.hosted) return <span className="chip gap-1.5 bg-white/80 px-3 py-1.5 text-slate-600 ring-1 ring-line"><span className="size-2 rounded-full bg-emerald-500" />{health.provider}<Info text="This is the public demo, running on a free AI key with usage limits. On your own computer HireLens uses Claude Code with no key." /></span>;
  const ready = health.claudeCode === "ready";
  const fallback = health.offline ? "keyword matching (offline)" : health.provider;
  const text = ready ? health.provider : health.claudeCode === "checking" ? "Checking Claude Code…" : health.claudeCode === "signed-out" ? "Claude Code: sign-in needed" : "Claude Code not found";
  const help = ready
    ? "Every AI step runs on Claude Code on this computer. No API key is used."
    : health.claudeCode === "signed-out"
      ? `Open Terminal, run: claude  then type /login and sign in. This turns green within 30 seconds. Until then the app uses ${fallback}.`
      : `Install Claude Code (https://claude.com/claude-code), then run claude and /login. Until then the app uses ${fallback}.`;
  return (
    <span className={`chip gap-1.5 bg-white/80 px-3 py-1.5 ring-1 ring-line ${ready ? "text-slate-600" : "text-amber-700"}`}>
      <span className={`size-2 rounded-full ${ready ? "bg-emerald-500" : "bg-amber-500"}`} />
      {text}
      <Info text={help} />
    </span>
  );
}
