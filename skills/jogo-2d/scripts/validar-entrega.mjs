#!/usr/bin/env node
// Validação independente do contrato de entrega de um jogo da collection,
// com as mesmas regras do importador do portal e as da CSP. Não depende das
// node_modules do jogo. Sai com código 1 se houver erro.
//
// Uso: node validar-entrega.mjs <slug | pasta do jogo> [--collection <pasta>] [--ready]
//   --ready  exige status "ready" (antes de abrir a PR final ou importar).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { args, locate, git, readJson, listFiles, webpSize, pngSize, GENRES, SLUG } from "./lib.mjs";

const opts = args();
const input = opts._[0];
if (!input) throw Error("Informe o slug ou a pasta do jogo.");
let dir = path.resolve(input);
if (!fs.existsSync(path.join(dir, "game.json"))) {
  const collection = locate(opts).collection;
  if (collection) dir = path.join(collection, "jogos", input);
}
if (!fs.existsSync(path.join(dir, "game.json"))) throw Error(`game.json não encontrado para ${input}.`);

const errors = [];
const warnings = [];
const ok = [];
const check = (cond, msg) => (cond ? true : (errors.push(msg), false));
const warn = (cond, msg) => cond || warnings.push(msg);

// game.json — mesmas regras do importador (scripts/import-games.mjs do portal).
const g = readJson(path.join(dir, "game.json"));
check(SLUG.test(g.id || ""), `id inválido: ${g.id}`);
check(g.id === path.basename(dir), `id (${g.id}) diferente do nome da pasta (${path.basename(dir)})`);
check(["draft", "ready"].includes(g.status), `status deve ser draft ou ready (${g.status})`);
if (opts.ready) check(g.status === "ready", "status precisa ser ready para importar no portal");
for (const field of ["title", "description", "version", "imageAlt", "developer"])
  check(typeof g[field] === "string" && g[field].trim(), `game.json: ${field} obrigatório`);
check(GENRES.includes(g.genre), `gênero inválido: ${g.genre}`);
check(["js", "godot"].includes(g.engine), `engine inválida: ${g.engine}`);
check(/^\d+\.\d+\.\d+$/.test(g.version || ""), `versão deve ser semver: ${g.version}`);
warn((g.description || "").length <= 160, `descrição com ${g.description?.length} caracteres (recomendado até 160)`);
const pkgFile = path.join(dir, "package.json");
if (fs.existsSync(pkgFile)) check(readJson(pkgFile).version === g.version, "versão do package.json diferente do game.json");

// Arquivos obrigatórios.
for (const name of ["README.md", "CHANGELOG.md", "CREDITS.md", "cover.webp", "web/index.html"])
  check(fs.existsSync(path.join(dir, name)) && fs.statSync(path.join(dir, name)).isFile(), `${name} ausente`);
const changelog = fs.existsSync(path.join(dir, "CHANGELOG.md")) ? fs.readFileSync(path.join(dir, "CHANGELOG.md"), "utf8") : "";
check(changelog.includes(g.version), `CHANGELOG.md não menciona a versão ${g.version}`);
const readme = fs.existsSync(path.join(dir, "README.md")) ? fs.readFileSync(path.join(dir, "README.md"), "utf8") : "";
warn(readme.includes(g.version), `README.md não menciona a versão ${g.version}`);
warn(!/<!--/.test(readme), "README.md ainda tem comentários <!-- --> do template para preencher");

// Capa 640×400 WebP.
if (fs.existsSync(path.join(dir, "cover.webp"))) {
  const size = webpSize(fs.readFileSync(path.join(dir, "cover.webp")));
  check(size, "cover.webp não é WebP válido");
  if (size) check(size.width === 640 && size.height === 400, `capa com ${size.width}×${size.height}; precisa ser 640×400`);
}
const favicon = path.join(dir, "web", "favicon.png");
if (fs.existsSync(favicon)) {
  const size = pngSize(fs.readFileSync(favicon));
  warn(size && size.width === size.height, "favicon.png não é quadrado");
}

// Entrega web/: arquivos públicos, caminhos relativos, sem inline (CSP).
const web = path.join(dir, "web");
const files = listFiles(web);
for (const f of files) {
  check(!f.split("/").some((part) => part.startsWith(".")), `arquivo oculto na entrega: web/${f}`);
  check(!/\.(pem|key|env|map)$/i.test(f), `arquivo privado ou source map na entrega: web/${f}`);
}
for (const f of listFiles(web).map((f) => path.join(web, f)))
  check(!fs.lstatSync(f).isSymbolicLink(), `link simbólico na entrega: ${f}`);
const totalBytes = files.reduce((sum, f) => sum + fs.statSync(path.join(web, f)).size, 0);
warn(totalBytes < 25 * 1024 * 1024, `entrega com ${(totalBytes / 1048576).toFixed(1)} MB (pesada para o portal)`);

if (fs.existsSync(path.join(web, "index.html"))) {
  const html = fs.readFileSync(path.join(web, "index.html"), "utf8");
  for (const [, content] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))
    check(!content.trim(), "script inline em web/index.html (bloqueado pela CSP)");
  check(!/\sstyle="/i.test(html), "atributo style inline em web/index.html (bloqueado pela CSP)");
  check(!/\son[a-z]+="/i.test(html), "handler inline (onclick=...) em web/index.html (bloqueado pela CSP)");
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (/^https?:\/\//.test(ref) || ref.startsWith("//")) check(false, `recurso externo em web/index.html: ${ref}`);
    else if (ref.startsWith("/")) check(false, `caminho absoluto em web/index.html (use ./): ${ref}`);
    else if (!ref.startsWith("#") && !ref.startsWith("data:"))
      check(fs.existsSync(path.join(web, ref.split(/[?#]/)[0])), `recurso ausente em web/: ${ref}`);
  }
  check(/<html[^>]*\slang="pt-BR"/i.test(html), '<html lang="pt-BR"> esperado como idioma base');
  for (const lang of ["pt", "en", "es"]) check(html.includes(`data-lang="${lang}"`), `seletor de idioma sem o botão ${lang.toUpperCase()}`);
}
for (const f of files.filter((f) => /\.(m?js)$/.test(f))) {
  const code = fs.readFileSync(path.join(web, f), "utf8");
  check(!code.includes("data:image/png;base64"), `web/${f}: imagem data: (bloqueada pela CSP img-src 'self')`);
  check(!code.includes("window.__game"), `web/${f}: gancho de depuração window.__game no build`);
  warn(!/https?:\/\/(?!www\.w3\.org|github\.com|phaser\.io|[\w.-]*phaser)[\w.-]+\.[a-z]{2,}\//i.test(code.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "")),
    `web/${f}: contém URLs externas; confira se nada é carregado de fora (CSP connect-src/img-src 'self')`);
  warn(!/\bnew Function\(|\beval\(/.test(code), `web/${f}: usa eval/new Function (bloqueado pela CSP sem 'unsafe-eval')`);
}

// Idiomas: mesmas chaves, listas e variáveis em en/es.
const locales = path.join(dir, "src", "locales.js");
if (fs.existsSync(locales)) {
  try {
    const { LOCALES } = await import(pathToFileURL(locales).href);
    const vars = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    for (const lang of ["en", "es"]) {
      // doc.title pode ficar só em português (o título do jogo não é traduzido).
      const missing = Object.keys(LOCALES.pt).filter((k) => k !== "doc.title" && !(k in (LOCALES[lang] || {})));
      const extra = Object.keys(LOCALES[lang] || {}).filter((k) => !(k in LOCALES.pt));
      warn(!missing.length, `${lang}: faltam chaves (aparecerão em português) ${missing.slice(0, 8).join(", ")}`);
      check(!extra.length, `${lang}: chaves que não existem em pt ${extra.slice(0, 8).join(", ")}`);
      for (const [k, v] of Object.entries(LOCALES.pt)) {
        const o = LOCALES[lang]?.[k];
        if (typeof v === "string" && typeof o === "string") check(vars(v) === vars(o), `${lang}.${k}: variáveis diferentes`);
        if (Array.isArray(v) && Array.isArray(o))
          (v.length ? check : warn)(v.length === o.length, `${lang}.${k}: listas de tamanhos diferentes (pt ${v.length}, ${lang} ${o.length})`);
      }
    }
    ok.push("idiomas en/es comparados com o português");
  } catch (e) {
    warnings.push(`não consegui importar src/locales.js para comparar idiomas (${e.message}); confira com o teste do jogo`);
  }
} else warnings.push("src/locales.js não encontrado: confira os idiomas pelo teste do próprio jogo");

// Nada de dependências instaladas ou cache versionados.
const tracked = (git(dir, "ls-files", "--", ".") || "").split("\n").filter(Boolean);
const leaked = tracked.filter((f) => /(^|\/)(node_modules|\.cache|\.vite|\.godot)\//.test(f) || /(^|\/)\.env/.test(f));
check(!leaked.length, `arquivos que não devem ser versionados: ${leaked.slice(0, 5).join(", ")}`);
const gitignore = path.join(dir, ".gitignore");
warn(fs.existsSync(gitignore) && /node_modules/.test(fs.readFileSync(gitignore, "utf8")), ".gitignore do jogo deveria ignorar node_modules/ e .cache/");

console.log(`${g.title} (${g.id}) ${g.version} — ${g.status}, ${g.genre}, ${files.length} arquivos em web/ (${(totalBytes / 1048576).toFixed(1)} MB)`);
for (const m of ok) console.log(`  ok: ${m}`);
for (const w of warnings) console.log(`  aviso: ${w}`);
for (const e of errors) console.log(`  ERRO: ${e}`);
if (errors.length) {
  console.log(`\n${errors.length} erro(s). Corrija antes de abrir a PR ou importar.`);
  process.exitCode = 1;
} else console.log("\nEntrega válida.");
