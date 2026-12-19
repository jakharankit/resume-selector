import { type ReactNode, useEffect, useState } from "react";
import type { VStatus } from "../types";

/** Circular score ring (0-100). */
export function Ring({ value, size = 52 }: { value: number; size?: number }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e8eaf6" strokeWidth="4" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#5b5ce6" strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[13px] font-semibold">{value}%</span>
    </div>
  );
}

const V: Record<VStatus, { label: string; cls: string; icon: string }> = {
  verified: { label: "Verified", cls: "bg-emerald-50 text-emerald-800", icon: "✓" },
  claimed_only: { label: "Claimed only", cls: "bg-amber-50 text-amber-800", icon: "◔" },
  contradicted: { label: "Contradicted", cls: "bg-red-50 text-red-700", icon: "!" },
  could_not_check: { label: "Could not check", cls: "bg-slate-100 text-slate-600", icon: "?" },
};
export const VBadge = ({ s }: { s: VStatus }) => <span className={`chip ${V[s].cls}`}>{V[s].icon} {V[s].label}</span>;

export function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    done: "bg-emerald-50 text-emerald-800", processing: "bg-amber-50 text-amber-800", error: "bg-red-50 text-red-700",
    unreadable: "bg-red-50 text-red-700", queued: "bg-slate-100 text-slate-600", reading: "bg-slate-100 text-slate-600",
    scoring: "bg-amber-50 text-amber-800", checking_links: "bg-brand-soft text-brand-dark",
  };
  const label: Record<string, string> = { checking_links: "Checking project links", processing: "In progress", unreadable: "Unreadable" };
  return <span className={`chip ${map[status] ?? "bg-slate-100"}`}>{label[status] ?? status[0].toUpperCase() + status.slice(1)}</span>;
}

export function Tag({ children, tone = "good" }: { children: ReactNode; tone?: "good" | "gap" }) {
  return <span className={`chip ${tone === "good" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{children}</span>;
}

export function Spinner() {
  return <span className="inline-block size-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />;
}

/** Re-runs `fn` every `ms` until it returns true. */
export function usePoll(fn: () => Promise<boolean>, ms = 1500) {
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
  }, []);
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fn().then((d) => live && setData(d)).catch((e: Error) => live && setError(e.message));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { data, error, setData };
}
