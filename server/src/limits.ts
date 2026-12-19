// Abuse protection for the public (hosted) copy, so strangers can't burn through the shared free AI key.
// Only active when HOSTED=true (set in render.yaml). Local runs are never limited.
// Counters live in memory: they reset when the server restarts, which is fine for a demo.
import type { RequestHandler } from "express";

export const HOSTED = process.env.HOSTED === "true";
/** Most resumes one screening may contain on the hosted copy. */
export const MAX_HOSTED_RESUMES = Number(process.env.MAX_RESUMES) || 15;

const perIp = new Map<string, number[]>(); // "bucket|ip" -> timestamps in the last hour
let day = "", dayCounts: Record<string, number> = {};

// Two kinds of AI work: a whole screening (many calls) and a single assistant-style call.
const SCREENING = { name: "screening", perIpHour: Number(process.env.RUNS_PER_IP_HOUR) || 4, perDay: Number(process.env.RUNS_PER_DAY) || 40 };
const AI = { name: "ai", perIpHour: Number(process.env.AI_PER_IP_HOUR) || 30, perDay: Number(process.env.AI_PER_DAY) || 400 };

/** Which bucket (if any) this request counts against. Reads are free. */
function bucketOf(method: string, path: string) {
  if (method !== "POST") return null;
  if (path === "/api/runs" || path === "/api/runs/demo") return SCREENING;
  if (/^\/api\/runs\/[^/]+\/retry$/.test(path) || path === "/api/rubric" || path === "/api/posting" || path.startsWith("/api/assistant")) return AI;
  return null;
}

export const hostedLimits: RequestHandler = (req, res, next) => {
  const b = HOSTED ? bucketOf(req.method, req.path) : null;
  if (!b) return next();
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; dayCounts = {}; }
  if ((dayCounts[b.name] ?? 0) >= b.perDay) {
    return void res.status(429).json({ error: "This free demo has hit its daily limit. Please try again tomorrow, or run HireLens on your own computer (see the README)." });
  }
  const key = `${b.name}|${req.ip}`;
  const now = Date.now();
  const recent = (perIp.get(key) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= b.perIpHour) {
    return void res.status(429).json({ error: `You've used the free demo a lot this hour (${b.perIpHour} per hour). Please wait a little, or run HireLens on your own computer.` });
  }
  recent.push(now);
  perIp.set(key, recent);
  dayCounts[b.name] = (dayCounts[b.name] ?? 0) + 1;
  next();
};
