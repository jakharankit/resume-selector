// Claude Code as the app's brain: every AI step runs the Claude Code CLI headless (`claude -p`) on this
// computer, using the Claude account signed in there. No API key is needed.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type ClaudeState = "checking" | "ready" | "signed-out" | "missing";
let state: ClaudeState = "checking";
let bin: string | null = null;
export const claudeState = () => state;

/** Where the `claude` command usually lives. CLAUDE_BIN wins; then PATH; then the usual install folders. */
function findClaude(): string | null {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  const home = os.homedir();
  const dirs = [...(process.env.PATH ?? "").split(path.delimiter), path.join(home, ".local", "bin"), path.join(home, ".claude", "local"), "/opt/homebrew/bin", "/usr/local/bin"];
  for (const d of dirs) {
    const p = path.join(d, "claude");
    if (fs.existsSync(p)) return p;
  }
  // The Claude desktop app ships its own copy of Claude Code.
  const appDir = path.join(home, "Library", "Application Support", "Claude", "claude-code");
  try {
    for (const v of fs.readdirSync(appDir).sort().reverse()) {
      const vdir = path.join(appDir, v);
      for (const sub of fs.readdirSync(vdir)) {
        const p = path.join(vdir, sub, "claude.app", "Contents", "MacOS", "claude");
        if (fs.existsSync(p)) return p;
      }
    }
  } catch { /* no desktop app */ }
  return null;
}

/**
 * Run one headless Claude Code call. No tools (it only reads the text we pass), no MCP servers, no project
 * settings, no saved session, and it runs in a temp folder so it never reads this repo. The prompt goes in
 * on stdin so long resumes are safe. Returns Claude Code's JSON result object.
 */
export async function runClaude(model: string, system: string, user: string, jsonSchema?: Record<string, unknown>, timeoutMs = 240_000): Promise<Record<string, unknown>> {
  bin ??= findClaude();
  if (!bin) throw new Error("Claude Code is not installed on this computer");
  const args = ["-p", "--output-format", "json", "--model", model, "--system-prompt", system, "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence"];
  if (jsonSchema) args.push("--json-schema", JSON.stringify(jsonSchema));
  const { stdout, stderr, code } = await new Promise<{ stdout: string; stderr: string; code: number | null }>((resolve, reject) => {
    const child = spawn(bin!, args, { cwd: os.tmpdir(), stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => reject(new Error(`Could not start Claude Code: ${e.message}`)));
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.on("close", (c) => { clearTimeout(timer); resolve({ stdout: out, stderr: err, code: c }); });
    child.stdin.end(user);
  });
  let res: Record<string, unknown>;
  try { res = JSON.parse(stdout); } catch { throw new Error(`Claude Code stopped (${code}) without an answer${stderr ? `: ${stderr.slice(0, 160)}` : ""}`); }
  if (res.is_error) {
    const msg = String(res.result ?? res.api_error ?? "error");
    if (/not logged in|login/i.test(msg)) state = "signed-out";
    throw new Error(`Claude Code: ${msg.slice(0, 200)}`);
  }
  return res;
}

/** Check once that Claude Code is installed and signed in. Re-checked every 30 s until it is ready. */
export async function probeClaude(): Promise<ClaudeState> {
  bin = findClaude();
  if (!bin) state = "missing";
  else {
    try { await runClaude("haiku", "Reply with the single word OK.", "ping", undefined, 60_000); state = "ready"; }
    catch (e) { state = /not logged in|login/i.test((e as Error).message) ? "signed-out" : "missing"; }
  }
  if (state !== "ready") setTimeout(() => void probeClaude(), 30_000).unref();
  return state;
}
