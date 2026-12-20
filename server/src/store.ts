// Runs are stored as JSON files in server/data/runs (zero setup). If MONGODB_URI is set, they are also
// mirrored to MongoDB so they survive redeploys on hosts with an ephemeral disk.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Run } from "./types.js";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "runs");
fs.mkdirSync(dir, { recursive: true });

const cache = new Map<string, Run>();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mongo: any = null;

export async function initStore() {
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".json")) continue;
    try { const r = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as Run; cache.set(r.id, r); } catch { /* skip bad file */ }
  }
  if (process.env.MONGODB_URI) {
    try {
      const mongoose = (await import("mongoose")).default;
      await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      mongo = mongoose.model("Run", new mongoose.Schema({ _id: String, data: mongoose.Schema.Types.Mixed }, { versionKey: false }));
      for (const d of (await mongo.find().lean()) as { _id: string; data: Run }[]) cache.set(d._id, d.data);
      console.log("MongoDB connected");
    } catch (e) {
      console.warn("MongoDB not available, using local files only:", (e as Error).message);
    }
  }
}

export const getRun = (id: string) => cache.get(id);
export const listRuns = () => [...cache.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export function saveRun(run: Run) {
  cache.set(run.id, run);
  fs.writeFileSync(path.join(dir, `${run.id}.json`), JSON.stringify(run));
  mongo?.updateOne({ _id: run.id }, { data: run }, { upsert: true }).catch(() => {});
}

export function deleteRun(id: string) {
  // Only ids we created (8 hex chars). Blocks "../" tricks that could delete other files.
  if (!/^[a-f0-9-]{1,36}$/i.test(id) || !cache.has(id)) return;
  cache.delete(id);
  fs.rmSync(path.join(dir, `${id}.json`), { force: true });
  mongo?.deleteOne({ _id: id }).catch(() => {});
}
