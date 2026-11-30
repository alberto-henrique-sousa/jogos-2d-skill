// Funções comuns dos scripts da skill jogo-2d. Sem dependências externas.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

export const COLLECTION_NAME = "jogos-da-quinta-serie-collection";
export const PORTAL_NAME = "jogos-da-quinta-serie";
export const SITE = "https://jogosdaquintaserie.com.br";
export const GENRES = ["arcade", "acao", "puzzle", "casual"];
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Lê --chave valor / --flag da linha de comando. */
export function args(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      out._.push(a);
      continue;
    }
    const [key, inline] = a.slice(2).split(/=(.*)/s);
    if (inline !== undefined) out[key] = inline;
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) out[key] = argv[++i];
    else out[key] = true;
  }
  return out;
}

const isCollection = (dir) =>
  fs.existsSync(path.join(dir, "jogos")) && fs.existsSync(path.join(dir, "README.md")) &&
  /Contrato de entrega/.test(fs.readFileSync(path.join(dir, "README.md"), "utf8"));
const isPortal = (dir) =>
  fs.existsSync(path.join(dir, "scripts", "import-games.mjs")) && fs.existsSync(path.join(dir, "public", "games.js"));

/**
 * Encontra a collection e o portal: --collection/--portal, variáveis
 * JOGOS_COLLECTION/JOGOS_PORTAL, ou subindo a partir da pasta atual e
 * procurando as pastas irmãs com os nomes padrão.
 */
export function locate(opts = {}) {
  const found = {
    collection: opts.collection || process.env.JOGOS_COLLECTION || null,
    portal: opts.portal || process.env.JOGOS_PORTAL || null,
  };
  let dir = path.resolve(opts.from || process.cwd());
  for (let i = 0; i < 8 && (!found.collection || !found.portal); i++) {
    for (const [key, name, test] of [
      ["collection", COLLECTION_NAME, isCollection],
      ["portal", PORTAL_NAME, isPortal],
    ]) {
      if (found[key]) continue;
      if (path.basename(dir) === name && test(dir)) found[key] = dir;
      else if (test(path.join(dir, name))) found[key] = path.join(dir, name);
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  for (const key of ["collection", "portal"]) if (found[key]) found[key] = path.resolve(found[key]);
  return found;
}

export function must(found, key) {
  if (!found[key])
    throw Error(
      `Não encontrei o ${key === "collection" ? "repositório da collection" : "portal"}. ` +
        `Passe --${key} <pasta> ou defina ${key === "collection" ? "JOGOS_COLLECTION" : "JOGOS_PORTAL"}.`,
    );
  return found[key];
}

export function run(cmd, argv, opts = {}) {
  try {
    return execFileSync(cmd, argv, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts }).trim();
  } catch (e) {
    if (opts.allowFail) return null;
    throw e;
  }
}

export const git = (repo, ...argv) => run("git", ["-C", repo, ...argv], { allowFail: true });

/** Caminho do gh: no PATH ou na instalação padrão do Windows. */
export function ghPath() {
  if (run("gh", ["--version"], { allowFail: true })) return "gh";
  for (const p of [
    "C:\\Program Files\\GitHub CLI\\gh.exe",
    "C:\\Program Files (x86)\\GitHub CLI\\gh.exe",
    path.join(process.env.LOCALAPPDATA || "", "Programs", "GitHub CLI", "gh.exe"),
  ])
    if (p && fs.existsSync(p)) return p;
  return null;
}

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
}

/** Lista arquivos (caminhos relativos com /) de uma pasta, recursivamente. */
export function listFiles(dir, base = dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) out.push(...listFiles(full, base));
    else out.push(path.relative(base, full).replaceAll("\\", "/"));
  }
  return out.sort();
}

/** Largura e altura de um WebP (VP8, VP8L e VP8X), sem dependências. */
export function webpSize(buf) {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") return null;
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  if (chunk === "VP8L") {
    const b = buf.subarray(21, 25);
    return { width: 1 + (b[0] | ((b[1] & 0x3f) << 8)), height: 1 + ((b[1] >> 6) | (b[2] << 2) | ((b[3] & 0x0f) << 10)) };
  }
  if (chunk === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  return null;
}

/** Largura e altura de um PNG. */
export function pngSize(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** Importa public/games.js do portal sem cache. */
export async function loadCatalog(portal) {
  const url = new URL(`file:///${path.join(portal, "public", "games.js").replaceAll("\\", "/")}`);
  return import(`${url.href}?t=${Date.now()}`);
}

/** Grava public/games.js no mesmo formato do importador do portal. */
export function writeCatalog(portal, games, genres) {
  const file = path.join(portal, "public", "games.js");
  // Preserva o fim de linha atual do arquivo (CRLF no Windows com autocrlf).
  const eol = fs.existsSync(file) && fs.readFileSync(file, "utf8").includes("\r\n") ? "\r\n" : "\n";
  const text = `// Atualizado pelo importador manual.\nexport const games = ${JSON.stringify(games, null, 2)};\n\nexport const genres = Object.freeze(${JSON.stringify(genres, null, 2)});\n`;
  fs.writeFileSync(file, eol === "\n" ? text : text.replaceAll("\n", eol));
}
