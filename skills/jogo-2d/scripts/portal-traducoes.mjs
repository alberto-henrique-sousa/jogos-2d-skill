#!/usr/bin/env node
// Grava as traduções em inglês e espanhol do card de um jogo no catálogo do
// portal (public/games.js). O importador do portal deixa `translations` vazio
// para jogos novos e quando título, descrição ou imageAlt mudam.
//
// Uso:
//   node portal-traducoes.mjs --slug <slug> --file traducoes.json [--portal <pasta>]
//   node portal-traducoes.mjs --slug <slug> --json '{"en":{...},"es":{...}}'
//   node portal-traducoes.mjs --missing      # lista jogos sem traduções completas
//
// Formato: {"en":{"title":"…","description":"…","imageAlt":"…"},"es":{…}}
// O título em inglês/espanhol é o nome traduzido do card (o jogo em si mantém
// o título em português).
import fs from "node:fs";
import { args, locate, must, loadCatalog, writeCatalog } from "./lib.mjs";

const opts = args();
const portal = must(locate(opts), "portal");
const { games, genres } = await loadCatalog(portal);
const FIELDS = ["title", "description", "imageAlt"];
const complete = (t) => ["en", "es"].every((l) => FIELDS.every((f) => typeof t?.[l]?.[f] === "string" && t[l][f].trim()));

if (opts.missing) {
  const missing = games.filter((g) => !complete(g.translations));
  if (!missing.length) console.log("Todos os jogos do catálogo têm traduções en/es completas.");
  for (const g of missing) console.log(`${g.url}  "${g.title}" — ${g.description}`);
  process.exit(0);
}

const slug = String(opts.slug || "");
const game = games.find((g) => g.url === `/jogos/${slug}/`);
if (!game) throw Error(`Jogo /jogos/${slug}/ não está no catálogo. Rode o importador antes.`);

const data = opts.file ? JSON.parse(fs.readFileSync(opts.file, "utf8").replace(/^﻿/, "")) : JSON.parse(String(opts.json || "{}"));
if (!complete(data)) throw Error(`Traduções incompletas: informe en e es com ${FIELDS.join(", ")}.`);
for (const lang of ["en", "es"])
  if (data[lang].description.length > 160) console.warn(`Aviso: descrição ${lang} com ${data[lang].description.length} caracteres.`);

game.translations = Object.fromEntries(["en", "es"].map((l) => [l, Object.fromEntries(FIELDS.map((f) => [f, data[l][f].trim()]))]));
writeCatalog(portal, games, genres);
console.log(`Traduções gravadas para ${game.url}:`);
for (const l of ["en", "es"]) console.log(`  ${l}: ${game.translations[l].title} — ${game.translations[l].description}`);
