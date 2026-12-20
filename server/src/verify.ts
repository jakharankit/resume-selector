// Deep project verification for finalists: follow GitHub / live-demo links and check that the claimed
// technology is really there (e.g. a "3D configurator in Three.js" should have `three` in package.json).
// Every result says HOW it was checked and WHERE, so the recruiter can click and see for themselves.
import { findTech, type Tech } from "./techs.js";
import type { Profile, Project, Verification, VerificationStatus } from "./types.js";

const TIMEOUT = 8000;
const MANIFESTS = ["package.json", "requirements.txt", "pyproject.toml", "go.mod", "Cargo.toml", "pubspec.yaml", "pom.xml", "build.gradle", "Pipfile"];

const ghHeaders = () => ({
  Accept: "application/vnd.github+json",
  "User-Agent": "hirelens-verifier",
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
});

// Links come from uploaded resumes, so never let them point the server at itself or a private network
// (localhost, 10.x, 192.168.x, cloud metadata at 169.254.x and so on).
function isPublicUrl(url: string) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return false;
    const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".internal") || h.endsWith(".local") || h === "0.0.0.0" || h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80")) return false;
    const m = h.match(/^(\d+)\.(\d+)\.\d+\.\d+$/);
    if (m) {
      const [a, b] = [Number(m[1]), Number(m[2])];
      if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return false;
    }
    return true;
  } catch { return false; }
}

async function get(url: string, headers: Record<string, string> = {}) {
  if (!isPublicUrl(url)) throw new Error("Blocked: not a public web address");
  return fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT), redirect: "follow" });
}

const withHttps = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);

function parseGithub(link: string): { owner: string; repo?: string } | null {
  const m = link.match(/github\.com\/([A-Za-z0-9-_.]+)(?:\/([A-Za-z0-9-_.]+))?/i);
  if (!m) return null;
  return { owner: m[1], repo: m[2]?.replace(/\.git$/, "") };
}

interface RepoFacts {
  url: string;
  ok: boolean;
  status: number;
  deps: { name: string; version: string; file: string }[];
  manifestFiles: string[];
  manifestTotal: number; // dependency files found in the repo (we read at most 20)
  scripts: { src: string; file: string }[]; // <script src> tags in the repo's HTML files (libraries loaded from a CDN)
  languages: string[];
  readme: string;
  meta: string; // e.g. "48 commits · last push 2026-11-02"
  error?: string;
}

/** Collect what a GitHub repo actually contains: dependencies, languages, README. */
async function repoFacts(owner: string, repo: string): Promise<RepoFacts> {
  const url = `https://github.com/${owner}/${repo}`;
  const facts: RepoFacts = { url, ok: false, status: 0, deps: [], manifestFiles: [], manifestTotal: 0, scripts: [], languages: [], readme: "", meta: "" };
  try {
    const r = await get(`https://api.github.com/repos/${owner}/${repo}`, ghHeaders());
    facts.status = r.status;
    if (r.status === 403 || r.status === 429) return await repoFactsViaRaw(owner, repo, facts);
    if (!r.ok) {
      facts.error = r.status === 404 ? "Repository not found (404)" : r.status === 403 ? "GitHub rate limit reached" : `GitHub returned ${r.status}`;
      return facts;
    }
    facts.ok = true;
    const info = (await r.json()) as { default_branch: string; pushed_at: string; fork: boolean; stargazers_count: number };
    const branch = info.default_branch;
    facts.meta = `${info.fork ? "fork · " : ""}last push ${info.pushed_at?.slice(0, 10)} · ${info.stargazers_count} stars`;

    const [langRes, treeRes, readmeRes] = await Promise.all([
      get(`https://api.github.com/repos/${owner}/${repo}/languages`, ghHeaders()),
      get(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`, ghHeaders()),
      get(`https://api.github.com/repos/${owner}/${repo}/readme`, { ...ghHeaders(), Accept: "application/vnd.github.raw" }),
    ]);
    if (langRes.ok) facts.languages = Object.keys((await langRes.json()) as Record<string, number>);
    if (readmeRes.ok) facts.readme = (await readmeRes.text()).slice(0, 20000);

    // Find dependency files anywhere in the repo (monorepos keep them in sub-folders), shallowest first.
    let paths: string[] = MANIFESTS;
    let htmlFiles: string[] = [];
    if (treeRes.ok) {
      const tree = (await treeRes.json()) as { tree: { path: string; type: string }[] };
      // Small games/demos often load libraries from a CDN in index.html instead of package.json.
      htmlFiles = tree.tree
        .filter((t) => t.type === "blob" && /\.html?$/i.test(t.path) && !t.path.includes("node_modules"))
        .map((t) => t.path)
        .sort((a, b) => a.split("/").length - b.split("/").length)
        .slice(0, 5);
      paths = tree.tree
        .filter((t) => t.type === "blob" && MANIFESTS.includes(t.path.split("/").pop()!) && !t.path.includes("node_modules"))
        .map((t) => t.path)
        .sort((a, b) => a.split("/").length - b.split("/").length);
      facts.manifestTotal = paths.length;
      paths = paths.slice(0, 20);
    }
    await Promise.all(
      paths.map(async (p) => {
        const res = await get(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${p}`).catch(() => null);
        if (!res?.ok) return;
        facts.manifestFiles.push(p);
        facts.deps.push(...parseDeps(p, await res.text()));
      }),
    );
    await Promise.all(
      htmlFiles.map(async (p) => {
        const res = await get(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${p}`).catch(() => null);
        if (!res?.ok) return;
        for (const m of (await res.text()).matchAll(/<script[^>]+src=["']([^"']+)["']/gi)) facts.scripts.push({ src: m[1].toLowerCase(), file: p });
      }),
    );
  } catch (e) {
    facts.error = `Could not reach GitHub (${(e as Error).name === "TimeoutError" ? "timeout" : (e as Error).message})`;
  }
  return facts;
}

/** Fallback when the GitHub API is rate limited: read dependency files straight from raw.githubusercontent.com. */
async function repoFactsViaRaw(owner: string, repo: string, facts: RepoFacts): Promise<RepoFacts> {
  for (const branch of ["main", "master"]) {
    const found = await Promise.all(
      MANIFESTS.map(async (p) => {
        const res = await get(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${p}`).catch(() => null);
        return res?.ok ? { p, body: await res.text() } : null;
      }),
    );
    const hits = found.filter((x): x is { p: string; body: string } => x !== null);
    if (!hits.length) continue;
    facts.ok = true;
    facts.meta = "read via raw files (GitHub API rate limited)";
    facts.manifestTotal = hits.length;
    for (const h of hits) { facts.manifestFiles.push(h.p); facts.deps.push(...parseDeps(h.p, h.body)); }
    const readme = await get(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/README.md`).catch(() => null);
    if (readme?.ok) facts.readme = (await readme.text()).slice(0, 20000);
    return facts;
  }
  facts.error = "GitHub rate limit reached and no dependency file found at the repo root";
  return facts;
}

function parseDeps(file: string, body: string) {
  const name = file.split("/").pop()!;
  const out: { name: string; version: string; file: string }[] = [];
  if (name === "package.json") {
    try {
      const j = JSON.parse(body);
      for (const key of ["dependencies", "devDependencies", "peerDependencies"])
        for (const [dep, v] of Object.entries(j[key] ?? {})) out.push({ name: dep.toLowerCase(), version: String(v), file });
    } catch { /* ignore broken JSON */ }
  } else {
    // Text manifests: take the first token of each line as a package name (good enough for requirements.txt, go.mod etc).
    for (const line of body.split("\n")) {
      const m = line.trim().match(/^["']?([A-Za-z0-9_.\-/@]+)["']?\s*(?:[=<>~^!: ]+\s*["']?([^\s"',]+))?/);
      if (m && !line.trim().startsWith("#")) out.push({ name: m[1].toLowerCase(), version: m[2] ?? "", file });
    }
  }
  return out;
}

interface LiveFacts { url: string; ok: boolean; status: number; html: string; error?: string; dead: boolean }

async function liveFacts(link: string): Promise<LiveFacts> {
  const url = withHttps(link);
  try {
    const r = await get(url, { "User-Agent": "Mozilla/5.0 hirelens-verifier" });
    const html = r.ok ? (await r.text()).slice(0, 400000).toLowerCase() : "";
    return { url, ok: r.ok, status: r.status, html, dead: r.status === 404 || r.status === 410, error: r.ok ? undefined : `HTTP ${r.status}` };
  } catch (e) {
    const msg = String((e as { cause?: { code?: string } }).cause?.code ?? (e as Error).name);
    // A domain that does not resolve is a dead link (contradiction); a timeout is just "could not check".
    return { url, ok: false, status: 0, html: "", dead: msg === "ENOTFOUND", error: msg === "TimeoutError" ? "timeout" : msg };
  }
}

type Check = { tech: string; status: VerificationStatus; detail: string };

const JS_LANGS = ["JavaScript", "TypeScript", "Vue", "Svelte", "Astro", "HTML", "CoffeeScript", "MDX"];
const PY_LANGS = ["Python", "Jupyter Notebook"];
const PY_FILES = ["requirements.txt", "pyproject.toml", "Pipfile"];
const ecoFiles = (tech: Tech, f: RepoFacts) =>
  f.manifestFiles.filter((m) => {
    const name = m.split("/").pop()!;
    return tech.eco === "py" ? PY_FILES.includes(name) : tech.eco === "any" ? true : name === "package.json";
  });

/**
 * Only real, installable libraries can be "contradicted": if we read the matching dependency files
 * (package.json for JS libraries, requirements.txt for Python) and the library is in none of them.
 * Concepts (Jamstack, MDX, serverless, VR), languages and unknown names are never contradicted.
 */
function checkTechInRepo(claim: string, tech: Tech | undefined, f: RepoFacts): Check {
  const label = tech?.name ?? claim;
  // Unknown names: try the usual package spellings ("Drizzle ORM" -> drizzle-orm, "Chakra UI" -> @chakra-ui/react).
  const c = claim.toLowerCase().trim();
  const depNames = tech ? tech.deps : [c, c.replace(/\s+/g, "-"), c.replace(/[\s.]+/g, ""), c.replace(/\.js$/, ""), `@${c.replace(/\s+/g, "-")}/react`];
  const dep = f.deps.find((d) => depNames.includes(d.name));
  if (dep) return { tech: label, status: "verified", detail: `${dep.name}${dep.version ? ` ${dep.version}` : ""} found in ${dep.file}` };
  const cdnMarkers = (tech ? [...tech.deps, ...(tech.html ?? [])] : depNames).filter((m) => m.length > 3);
  const script = f.scripts.find((s) => cdnMarkers.some((m) => s.src.includes(m)));
  if (script) return { tech: label, status: "verified", detail: `Loaded with a <script> tag in ${script.file} (${script.src.slice(0, 80)})` };
  const lang = tech?.languages?.find((l) => f.languages.includes(l));
  if (lang) return { tech: label, status: "verified", detail: `GitHub reports ${lang} code in the repo` };
  const aliases = tech ? tech.aliases.map((a) => a.trim()) : [claim.toLowerCase()];
  const inReadme = aliases.some((a) => a.length > 3 && f.readme.toLowerCase().includes(a));
  // The repo has no code at all in the tech's language (e.g. "React" on a pure C repo): that contradicts it.
  const needs = tech?.languages ?? (tech?.eco === "py" ? PY_LANGS : tech && tech.eco !== "any" && tech.deps.length ? JS_LANGS : null);
  if (needs && f.languages.length && !f.languages.some((l) => needs.includes(l)))
    return { tech: label, status: "contradicted", detail: `Repo has no ${needs.slice(0, 2).join("/")} code (languages: ${f.languages.slice(0, 4).join(", ")})` };
  if (!tech || !tech.deps.length)
    return { tech: label, status: "claimed_only", detail: inReadme ? "Mentioned in the README; not something a dependency file can prove" : "Not something a dependency file can prove" };
  const files = ecoFiles(tech, f);
  if (!files.length) return { tech: label, status: "could_not_check", detail: "No matching dependency file in the repo" };
  // Big monorepos: we may not have read the folder this project lives in, so don't accuse.
  if (f.manifestTotal > f.manifestFiles.length)
    return { tech: label, status: "could_not_check", detail: `Large repo (${f.manifestTotal} dependency files); ${tech.name} not in the ${f.manifestFiles.length} we read` };
  if (inReadme) return { tech: label, status: "claimed_only", detail: "Only mentioned in the README, not in any dependency file" };
  return { tech: label, status: "contradicted", detail: `Not in ${files.slice(0, 3).join(", ")}${files.length > 3 ? ` (+${files.length - 3} more)` : ""}` };
}

function checkTechOnSite(claim: string, tech: Tech | undefined, f: LiveFacts): Check {
  const label = tech?.name ?? claim;
  const markers = [...(tech?.html ?? []), ...(tech?.deps ?? [])].filter((m) => m.length > 3);
  const hit = markers.find((m) => f.html.includes(m.toLowerCase()));
  if (hit) return { tech: label, status: "verified", detail: `"${hit}" appears in the live page's HTML` };
  return { tech: label, status: "could_not_check", detail: "Site loads, but bundled code hides which libraries it uses" };
}

// When a project has several links, keep the most favourable result: a claim is only "contradicted"
// if every link we checked disagrees with it (e.g. a live site may use a library its linked repo doesn't).
const ORDER: VerificationStatus[] = ["verified", "could_not_check", "claimed_only", "contradicted"];
const best = (a: Check, b: Check) => (ORDER.indexOf(a.status) <= ORDER.indexOf(b.status) ? a : b);

export async function verifyProject(p: Project): Promise<Verification> {
  const claim = `${p.name}${p.techClaims.length ? ` (${p.techClaims.join(", ")})` : ""}`;
  const links = p.links.filter(Boolean);
  if (!links.length)
    return { project: p.name, claim, status: "claimed_only", method: "No GitHub or live link was given, so there is nothing to check.", evidence: "Claim rests on the resume text alone.", source: null, checks: [] };

  const repos = links.map(parseGithub).filter((g): g is { owner: string; repo: string } => Boolean(g?.repo));
  const sites = links.filter((l) => !/github\.com/i.test(l));
  const repoFactsList = await Promise.all(repos.slice(0, 2).map((r) => repoFacts(r.owner, r.repo)));
  const siteFactsList = await Promise.all(sites.slice(0, 2).map(liveFacts));

  // One check per technology: "Three.js" and "threejs" are the same claim.
  const seen = new Set<string>();
  const claims = (p.techClaims.length ? p.techClaims : [p.name]).filter((c) => {
    const key = (findTech(c)?.name ?? c).toLowerCase().trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const checks: Check[] = claims.map((claim) => {
    const tech = findTech(claim);
    let result: Check | null = null;
    for (const f of repoFactsList) {
      const c: Check = f.ok ? checkTechInRepo(claim, tech, f) : { tech: tech?.name ?? claim, status: "could_not_check", detail: f.status === 404 ? "Repo not found: it may be private or deleted" : f.error ?? "Repo unavailable" };
      result = result ? best(result, c) : c;
    }
    for (const f of siteFactsList) {
      const c: Check = f.ok ? checkTechOnSite(claim, tech, f) : { tech: tech?.name ?? claim, status: "could_not_check", detail: f.dead ? `Live link no longer loads (${f.error}); old demos often expire` : `Live link did not load (${f.error})` };
      result = result ? best(result, c) : c;
    }
    return result ?? { tech: tech?.name ?? claim, status: "claimed_only", detail: "No usable link" };
  });

  // Overall: any contradiction wins; otherwise verified if most claims are proven.
  const count = (s: VerificationStatus) => checks.filter((c) => c.status === s).length;
  let status: VerificationStatus;
  if (count("contradicted")) status = "contradicted";
  else if (count("verified") && count("verified") >= checks.length / 2) status = "verified";
  else if (count("could_not_check")) status = "could_not_check";
  else status = "claimed_only";

  const method = [
    repoFactsList.length ? `Read the GitHub repo's dependency files${repoFactsList[0].manifestFiles.length ? ` (${repoFactsList[0].manifestFiles.slice(0, 3).join(", ")})` : ""}, languages and README` : "",
    siteFactsList.length ? "loaded the live demo and scanned its HTML" : "",
  ].filter(Boolean).join("; ") + ".";
  const evidence = checks.map((c) => `${c.tech}: ${c.detail}`).join(" · ") + (repoFactsList[0]?.meta ? ` · Repo: ${repoFactsList[0].meta}` : "");
  return { project: p.name, claim, status, method, evidence, source: repoFactsList[0]?.url ?? siteFactsList[0]?.url ?? null, checks };
}

/** Checks the GitHub profile link itself (exists? how many public repos?). */
export async function verifyGithubProfile(profile: Profile): Promise<Verification | null> {
  const link = profile.links.map(parseGithub).find((g) => g && !g.repo);
  if (!link) return null;
  const base = { project: "GitHub profile", claim: `github.com/${link.owner}`, source: `https://github.com/${link.owner}`, checks: [] };
  try {
    const r = await get(`https://api.github.com/users/${link.owner}`, ghHeaders());
    if (r.status === 404) return { ...base, status: "contradicted", method: "Looked up the username on the GitHub API.", evidence: "This GitHub account does not exist." };
    if (!r.ok) return { ...base, status: "could_not_check", method: "Looked up the username on the GitHub API.", evidence: `GitHub returned ${r.status}.` };
    const u = (await r.json()) as { public_repos: number; created_at: string; followers: number };
    return { ...base, status: "verified", method: "Looked up the username on the GitHub API.", evidence: `Account exists since ${u.created_at.slice(0, 10)} with ${u.public_repos} public repos and ${u.followers} followers.` };
  } catch {
    return { ...base, status: "could_not_check", method: "Looked up the username on the GitHub API.", evidence: "GitHub could not be reached." };
  }
}

export async function verifyCandidate(profile: Profile): Promise<Verification[]> {
  const projects = profile.projects.slice(0, 4);
  const [gh, ...rest] = await Promise.all([verifyGithubProfile(profile), ...projects.map(verifyProject)]);
  return [...rest, ...(gh ? [gh] : [])];
}
