#!/usr/bin/env node
// Diagnóstico do ambiente: encontra collection e portal, confere ferramentas,
// branch e alterações locais, e lista os jogos da collection e do catálogo.
// Uso: node ambiente.mjs [--collection <pasta>] [--portal <pasta>] [--json]
import fs from "node:fs";
import path from "node:path";
import { args, locate, run, git, ghPath, readJson, loadCatalog } from "./lib.mjs";

const opts = args();
const found = locate(opts);
const report = { ...found, tools: {}, repos: {}, games: [], catalog: [], problems: [] };

const version = (cmd, argv = ["--version"]) => run(cmd, argv, { allowFail: true })?.split("\n")[0] ?? null;
report.tools.node = process.version;
report.tools.npm = run("npm -v", [], { allowFail: true, shell: true });
report.tools.git = version("git");
report.tools.gh = ghPath();
report.tools.ghAuth = report.tools.gh ? run(report.tools.gh, ["auth", "status"], { allowFail: true }) !== null : false;
report.tools.docker = version("docker");
report.tools.dockerRunning = run("docker", ["info", "--format", "{{.ServerVersion}}"], { allowFail: true }) !== null;
const chrome = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  path.join(process.env.LOCALAPPDATA || "", "Google", "Chrome", "Application", "chrome.exe"),
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p) => fs.existsSync(p));
report.tools.chrome = chrome ?? null;

if (Number(process.versions.node.split(".")[0]) < 22) report.problems.push("Node.js 22.12+ é necessário (o portal usa Node 24).");
if (!report.tools.gh) report.problems.push("GitHub CLI (gh) não encontrado: necessário para abrir e mesclar PRs.");
else if (!report.tools.ghAuth) report.problems.push("gh sem login: rode `gh auth login`.");
if (!report.tools.docker) report.problems.push("Docker não encontrado: necessário para testar no Nginx real e para o deploy.");
else if (!report.tools.dockerRunning) report.problems.push("Docker instalado mas parado: abra o Docker Desktop.");
if (!report.tools.chrome) report.problems.push("Google Chrome não encontrado: os testes test:build usam o canal chrome (ou defina GAME_TEST_CHANNEL=msedge).");

for (const key of ["collection", "portal"]) {
  const repo = found[key];
  if (!repo) {
    report.problems.push(`${key} não encontrado (use --${key} ou ${key === "collection" ? "JOGOS_COLLECTION" : "JOGOS_PORTAL"}).`);
    continue;
  }
  git(repo, "fetch", "--quiet", "origin");
  const info = {
    branch: git(repo, "branch", "--show-current"),
    dirty: git(repo, "status", "--porcelain") || "",
    head: git(repo, "rev-parse", "--short", "HEAD"),
    remote: git(repo, "remote", "get-url", "origin"),
    behind: Number(git(repo, "rev-list", "--count", "HEAD..origin/main") || 0),
  };
  report.repos[key] = info;
  if (info.dirty) report.problems.push(`${key} tem alterações locais não commitadas.`);
  if (info.branch !== "main") report.problems.push(`${key} está na branch ${info.branch}, não na main.`);
  if (info.behind) report.problems.push(`${key} está ${info.behind} commit(s) atrás de origin/main: rode git pull --ff-only.`);
}

if (found.collection) {
  const dir = path.join(found.collection, "jogos");
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!item.isDirectory()) continue;
    const manifest = path.join(dir, item.name, "game.json");
    if (!fs.existsSync(manifest)) continue;
    const g = readJson(manifest);
    const vite = path.join(dir, item.name, "vite.config.js");
    const ports = fs.existsSync(vite) ? [...fs.readFileSync(vite, "utf8").matchAll(/port:\s*(\d+)/g)].map((m) => +m[1]) : [];
    report.games.push({ id: g.id, title: g.title, version: g.version, status: g.status, genre: g.genre, engine: g.engine, developer: g.developer, ports });
  }
}
if (found.portal) {
  try {
    const { games } = await loadCatalog(found.portal);
    report.catalog = games.map((g) => ({
      url: g.url,
      title: g.title,
      translations: Object.keys(g.translations || {}).sort().join(",") || "(nenhuma)",
    }));
  } catch (e) {
    report.problems.push(`Não consegui ler public/games.js do portal: ${e.message}`);
  }
}

if (opts.json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Collection: ${found.collection ?? "NÃO ENCONTRADA"}`);
  console.log(`Portal:     ${found.portal ?? "NÃO ENCONTRADO"}`);
  console.log(`Ferramentas: node ${report.tools.node}, npm ${report.tools.npm}, gh ${report.tools.gh ? `"${report.tools.gh}"${report.tools.ghAuth ? " (logado)" : " (sem login)"}` : "ausente"}, docker ${report.tools.dockerRunning ? "rodando" : report.tools.docker ? "parado" : "ausente"}, chrome ${report.tools.chrome ? "ok" : "ausente"}`);
  for (const [key, info] of Object.entries(report.repos))
    console.log(`${key}: branch ${info.branch} @ ${info.head}${info.dirty ? " (com alterações)" : ""}${info.behind ? `, ${info.behind} atrás` : ""}`);
  console.log("\nJogos na collection:");
  for (const g of report.games)
    console.log(`  ${g.id.padEnd(28)} ${g.version.padEnd(8)} ${g.status.padEnd(6)} ${g.genre.padEnd(7)} portas ${g.ports.join("/") || "-"}`);
  console.log("\nCatálogo do portal:");
  for (const g of report.catalog) console.log(`  ${g.url.padEnd(34)} traduções: ${g.translations}`);
  console.log(report.problems.length ? `\nProblemas:\n- ${report.problems.join("\n- ")}` : "\nSem problemas.");
}
