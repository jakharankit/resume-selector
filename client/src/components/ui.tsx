import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { VStatus } from "../types";

/* ---------------- Data visuals ---------------- */

/** Circular score ring (0-100). */
export function Ring({ value, size = 52, stroke = 4 }: { value: number; size?: number; stroke?: number }) {
  const r = (size - stroke * 2) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Score ${value} percent`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e6e7fb" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#ringGrad)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(100, value)) / 100)} style={{ transition: "stroke-dashoffset .6s ease" }} />
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7c6cf6" /><stop offset="1" stopColor="#4f46e5" /></linearGradient>
        </defs>
      </svg>
      <span className="absolute inset-0 grid place-items-center font-semibold" style={{ fontSize: size * 0.24 }}>{value}%</span>
    </div>
  );
}

/** Half-circle gauge made of thick rounded segments with a needle (0-100). */
export function Gauge({ value, size = 260 }: { value: number; size?: number }) {
  const N = 17;
  const cx = 130, cy = 130;
  const v = Math.max(0, Math.min(100, value));
  const lit = Math.round((v / 100) * (N - 1));
  const angle = (deg: number) => (Math.PI * (180 - deg)) / 180;
  const pt = (r: number, deg: number) => [cx + r * Math.cos(angle(deg)), cy - r * Math.sin(angle(deg))];
  const needle = pt(58, (v / 100) * 180);
  return (
    <svg viewBox="-14 0 288 150" width={size} role="img" aria-label={`Gauge at ${v} percent`}>
      {Array.from({ length: N }, (_, i) => {
        const deg = (i / (N - 1)) * 180;
        const [x1, y1] = pt(80, deg);
        const [x2, y2] = pt(108, deg);
        const on = i <= lit;
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={11} strokeLinecap="round"
          stroke={on ? `hsl(${243 - i * 1.5} 80% ${62 + i * 0.4}%)` : "#eceefe"} style={{ transition: "stroke .4s" }} />;
      })}
      {[0, 25, 50, 75, 100].map((t) => {
        const [x, y] = pt(124, (t / 100) * 180);
        return <text key={t} x={x} y={y + 4} textAnchor="middle" fontSize="11" fill="#6b7280">{t}</text>;
      })}
      <line x1={cx} y1={cy} x2={needle[0]} y2={needle[1]} stroke="#141625" strokeWidth={4} strokeLinecap="round" style={{ transition: "all .6s ease" }} />
      <circle cx={cx} cy={cy} r={7} fill="#141625" />
    </svg>
  );
}

/** Chunky proportional bars with a legend, like a mini stacked chart. */
export function Bars({ items }: { items: { label: string; value: number; color: string }[] }) {
  const total = Math.max(1, items.reduce((s, i) => s + i.value, 0));
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4 text-sm text-muted">
        {items.map((i) => (
          <span key={i.label} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full ring-1 ring-black/5" style={{ background: i.color }} />{i.label}</span>
        ))}
      </div>
      <div className="flex items-end gap-2">
        {items.map((i) => (
          <div key={i.label} className="min-w-[52px] border-l border-dashed border-slate-300 pl-0" style={{ flex: `${Math.max(i.value / total, 0.12)} 1 0` }}>
            <div className="mb-8 pl-2 text-lg font-medium">{i.value}</div>
            <div className="h-12 rounded-xl ring-1 ring-black/5" style={{ background: i.color, transition: "all .5s" }} title={`${i.label}: ${i.value}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Small pieces ---------------- */

const V: Record<VStatus, { label: string; cls: string; icon: string; help: string }> = {
  verified: { label: "Confirmed", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200", icon: "✓", help: "We opened the linked code or site and found what the resume says." },
  claimed_only: { label: "Not proven", cls: "bg-amber-50 text-amber-700 ring-amber-200", icon: "◔", help: "Nothing we could open proves or disproves it. The claim rests on the resume text." },
  contradicted: { label: "Didn't match", cls: "bg-red-50 text-red-700 ring-red-200", icon: "!", help: "The linked code does not use what the resume says it uses." },
  could_not_check: { label: "Couldn't check", cls: "bg-slate-100 text-slate-600 ring-slate-200", icon: "?", help: "The link was private, offline, or its code is hidden. This never lowers the score." },
};
export const VBadge = ({ s }: { s: VStatus }) => <span className={`chip ring-1 ${V[s].cls}`} title={V[s].help}>{V[s].icon} {V[s].label}</span>;
export const vHelp = (s: VStatus) => V[s].help;

const STATUS: Record<string, { label: string; cls: string }> = {
  done: { label: "Done", cls: "bg-emerald-50 text-emerald-700" },
  processing: { label: "In progress", cls: "bg-amber-50 text-amber-700" },
  error: { label: "Failed", cls: "bg-red-50 text-red-700" },
  unreadable: { label: "Unreadable", cls: "bg-red-50 text-red-700" },
  queued: { label: "Waiting", cls: "bg-slate-100 text-slate-600" },
  reading: { label: "Reading", cls: "bg-slate-100 text-slate-600" },
  scoring: { label: "Scoring", cls: "bg-amber-50 text-amber-700" },
  checking_links: { label: "Checking links", cls: "bg-brand-soft text-brand-dark" },
};
export function StatusChip({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, cls: "bg-slate-100" };
  return <span className={`chip ${s.cls}`}>{["scoring", "checking_links", "processing"].includes(status) && <span className="size-1.5 animate-pulse rounded-full bg-current" />}{s.label}</span>;
}

export function Tag({ children, tone = "good" }: { children: ReactNode; tone?: "good" | "gap" | "warn" }) {
  const cls = { good: "bg-emerald-50 text-emerald-700", gap: "bg-red-50 text-red-700", warn: "bg-amber-100 text-amber-900" }[tone];
  return <span className={`chip ${cls}`}>{children}</span>;
}

export function Delta({ value, suffix = "" }: { value: number; suffix?: string }) {
  if (!value) return null;
  return <span className={`chip ${value > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>{value > 0 ? "+" : ""}{value}{suffix}</span>;
}

export const Spinner = ({ light }: { light?: boolean }) => (
  <span className={`inline-block size-4 animate-spin rounded-full border-2 ${light ? "border-white" : "border-brand"} border-t-transparent`} aria-label="Loading" />
);

export const Skeleton = ({ className = "" }: { className?: string }) => <div className={`skeleton ${className}`} />;

export function CardHead({ title, to, action, children }: { title: string; to?: string; action?: string; children?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="card-title">{title}</h2>
      <div className="flex items-center gap-3">
        {children}
        {to && <Link to={to} className="link">{action ?? "View all"} ↗</Link>}
      </div>
    </div>
  );
}

export function Empty({ icon = "✦", title, text, children }: { icon?: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="grid place-items-center rounded-3xl border border-dashed border-slate-300 px-6 py-10 text-center">
      <div className="mb-3 grid size-11 place-items-center rounded-2xl bg-brand-soft text-brand">{icon}</div>
      <div className="font-semibold">{title}</div>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/** Small ⓘ that explains a term on hover/focus (help and documentation). */
export function Info({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex align-middle">
      <button type="button" className="focus-ring grid size-4 place-items-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600" aria-label={text}>i</button>
      <span role="tooltip" className="pointer-events-none absolute bottom-6 left-1/2 z-30 w-64 -translate-x-1/2 rounded-xl bg-ink px-3 py-2 text-xs font-normal leading-5 text-white opacity-0 shadow-xl transition group-hover:opacity-100 group-focus-within:opacity-100">{text}</span>
    </span>
  );
}

/* ---------------- Toasts and confirm dialog (system status, undo) ---------------- */

type ToastT = { id: number; text: string; tone: "ok" | "error"; undo?: () => void };
let pushToast: (t: Omit<ToastT, "id">) => void = () => {};
export const toast = (text: string, opts: { tone?: "ok" | "error"; undo?: () => void } = {}) => pushToast({ text, tone: opts.tone ?? "ok", undo: opts.undo });

export function Toaster() {
  const [items, setItems] = useState<ToastT[]>([]);
  useEffect(() => {
    pushToast = (t) => {
      const id = Date.now() + Math.random();
      setItems((x) => [...x, { ...t, id }]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), t.undo ? 6000 : 3500);
    };
  }, []);
  return (
    <div className="fixed bottom-5 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`rise flex items-center gap-4 rounded-2xl px-4 py-3 text-sm text-white shadow-2xl ${t.tone === "error" ? "bg-red-600" : "bg-ink"}`}>
          {t.text}
          {t.undo && <button className="font-semibold text-violet underline" onClick={() => { t.undo!(); setItems((x) => x.filter((i) => i.id !== t.id)); }}>Undo</button>}
        </div>
      ))}
    </div>
  );
}

type ConfirmT = { title: string; text: string; confirm: string; resolve: (ok: boolean) => void };
let openConfirm: (c: ConfirmT) => void = () => {};
export const confirmDialog = (title: string, text: string, confirm = "Delete") =>
  new Promise<boolean>((resolve) => openConfirm({ title, text, confirm, resolve }));

export function ConfirmHost() {
  const [c, setC] = useState<ConfirmT | null>(null);
  useEffect(() => { openConfirm = setC; }, []);
  useEffect(() => {
    if (!c) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (c.resolve(false), setC(null));
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [c]);
  if (!c) return null;
  const done = (ok: boolean) => { c.resolve(ok); setC(null); };
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-ink/30 p-4 backdrop-blur-sm" onClick={() => done(false)}>
      <div role="alertdialog" aria-modal="true" className="glass rise w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold">{c.title}</h3>
        <p className="mt-2 text-sm text-muted">{c.text}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={() => done(false)} autoFocus>Cancel</button>
          <button className="btn bg-red-600 text-white" onClick={() => done(true)}>{c.confirm}</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Hooks ---------------- */

/** Re-runs `fn` every `ms` until it returns true. */
export function usePoll(fn: () => Promise<boolean>, ms = 1500, deps: unknown[] = []) {
  useEffect(() => {
    let stop = false;
    let t: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const done = await fn().catch(() => false);
      if (!stop && !done) t = setTimeout(tick, ms);
    };
    void tick();
    return () => { stop = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setError(null);
    fn().then((d) => live && setData(d)).catch((e: Error) => live && setError(e.message));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, error, setData, reload: () => setN((x) => x + 1) };
}

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/* ---------------- Plain-language verdicts (shared by Results and Candidate pages) ---------------- */

export type Tone = "green" | "teal" | "amber" | "red" | "slate";
export const TONE: Record<Tone, string> = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  teal: "bg-sky-50 text-sky-800 ring-sky-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
};

/** Turns the numbers into words a non-recruiter understands. Computed in code, the same way every time. */
export function verdictOf(c: { total: number; mustHaveFailed: boolean; status: string }): { label: string; tone: Tone; note: string } {
  if (c.status === "unreadable" || c.status === "error") return { label: "Couldn't read", tone: "slate", note: "Open the file yourself." };
  if (c.mustHaveFailed) return { label: "Missing an essential", tone: "red", note: "Does not meet a requirement marked as essential." };
  if (c.total >= 75) return { label: "Strong match", tone: "green", note: "Meets most of what the job needs, with proof." };
  if (c.total >= 60) return { label: "Good match", tone: "teal", note: "Meets the core needs; a few gaps to ask about." };
  if (c.total >= 40) return { label: "Partial match", tone: "amber", note: "Some relevant experience, but clear gaps." };
  return { label: "Weak match", tone: "slate", note: "Little evidence for what this job needs." };
}

export function VerdictPill({ c, big }: { c: Parameters<typeof verdictOf>[0]; big?: boolean }) {
  const v = verdictOf(c);
  return <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold ring-1 ${TONE[v.tone]} ${big ? "px-4 py-1.5 text-base" : "px-3 py-1 text-[13px]"}`} title={v.note}>{v.label}</span>;
}

/** 0-4 criterion score in words. */
export const LEVEL: { label: string; tone: Tone }[] = [
  { label: "Not shown", tone: "red" },
  { label: "Only listed", tone: "amber" },
  { label: "Some experience", tone: "amber" },
  { label: "Strong", tone: "green" },
  { label: "Excellent", tone: "green" },
];
export const importance = (w: number) => (w >= 5 ? "Essential" : w >= 4 ? "Very important" : w >= 3 ? "Important" : "Nice to have");
export const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
