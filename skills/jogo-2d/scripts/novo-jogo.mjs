#!/usr/bin/env node
// Cria jogos/<slug>/ na collection a partir do template Phaser da skill:
// menus, pausa, idiomas PT | EN | ES, progresso salvo, áudio sintetizado,
// capa/favicon gerados, build em web/ e testes com a CSP do portal.
//
// Uso:
//   node novo-jogo.mjs --slug nome-do-jogo --title "Nome do Jogo" --genre arcade
//     [--description "Até 160 caracteres."] [--developer asousa] [--collection <pasta>]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { args, locate, must, readJson, GENRES, SLUG } from "./lib.mjs";

const opts = args();
const collection = must(locate(opts), "collection");
const slug = String(opts.slug || "");
const title = String(opts.title || "").trim();
const genre = String(opts.genre || "arcade");
const description = String(opts.description || `Jogue ${title} no Jogos da Quinta Série.`).trim();

if (!SLUG.test(slug)) throw Error("--slug obrigatório, em kebab-case sem acentos (ex.: novo-jogo).");
if (!title) throw Error("--title obrigatório.");
if (!GENRES.includes(genre)) throw Error(`--genre deve ser ${GENRES.join(", ")}.`);
if (description.length > 160) throw Error(`Descrição com ${description.length} caracteres; o limite é 160.`);

const games = path.join(collection, "jogos");
const target = path.join(games, slug);
if (fs.existsSync(target)) throw Error(`Já existe ${target}. Para atualizar um jogo, edite-o diretamente.`);

// Desenvolvedor: o informado, ou o mais comum entre os jogos existentes.
const existing = fs
  .readdirSync(games, { withFileTypes: true })
  .filter((d) => d.isDirectory() && fs.existsSync(path.join(games, d.name, "game.json")))
  .map((d) => ({ dir: path.join(games, d.name), g: readJson(path.join(games, d.name, "game.json")) }));
const counts = {};
for (const { g } of existing) if (g.developer) counts[g.developer] = (counts[g.developer] || 0) + 1;
const developer = String(opts.developer || Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "asousa");

// Portas livres: a próxima depois das usadas pelos outros jogos (dev 517x, preview 417x).
const ports = existing.flatMap(({ dir }) => {
  const file = path.join(dir, "vite.config.js");
  return fs.existsSync(file) ? [...fs.readFileSync(file, "utf8").matchAll(/port:\s*(\d+)/g)].map((m) => +m[1]) : [];
});
const devPort = Math.max(5172, ...ports.filter((p) => p >= 5000 && p < 6000)) + 1;
const previewPort = Math.max(4172, ...ports.filter((p) => p >= 4000 && p < 5000)) + 1;

const today = new Date().toISOString().slice(0, 10);
const values = {
  __SLUG__: slug,
  __TITLE__: title,
  __GENRE__: genre,
  __DESCRIPTION__: description,
  __DEVELOPER__: developer,
  __DEV_PORT__: String(devPort),
  __PREVIEW_PORT__: String(previewPort),
  __DATE__: today,
};
const jsonSafe = (s) => JSON.stringify(s).slice(1, -1);
const htmlSafe = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const jsSafe = (s) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

const template = fileURLToPath(new URL("../templates/phaser/", import.meta.url));
const created = [];
function copy(dir, rel = "") {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const from = path.join(dir, item.name);
    const name = item.name === "gitignore" ? ".gitignore" : item.name;
    const to = path.join(target, rel, name);
    if (item.isDirectory()) {
      fs.mkdirSync(to, { recursive: true });
      copy(from, path.join(rel, item.name));
      continue;
    }
    let text = fs.readFileSync(from, "utf8");
    const ext = path.extname(name);
    const escape = ext === ".json" ? jsonSafe : ext === ".html" ? htmlSafe : /\.(m?js|cjs)$/.test(ext) ? jsSafe : (s) => s;
    for (const [key, value] of Object.entries(values)) text = text.replaceAll(key, escape(value));
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, text);
    created.push(path.join(rel, name).replaceAll("\\", "/"));
  }
}
fs.mkdirSync(target, { recursive: true });
copy(template);
fs.mkdirSync(path.join(target, "public", "assets"), { recursive: true });

console.log(`Criado ${target}`);
console.log(`  título "${title}", gênero ${genre}, desenvolvedor ${developer}`);
console.log(`  portas: dev ${devPort}, preview ${previewPort}`);
console.log(`  ${created.length} arquivos. Próximos passos:`);
console.log(`    cd "${target}"`);
console.log("    npm.cmd install   # gera o package-lock.json (versionar)");
console.log("    npm.cmd run build && npm.cmd test && npm.cmd run test:build");
