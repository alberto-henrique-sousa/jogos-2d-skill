#!/usr/bin/env node
// Lista (ou remove com --apply) arquivos em public/jogos/<slug>/ do portal que
// não existem mais em jogos/<slug>/web/ da collection. O importador copia por
// cima e não apaga nada, então bundles antigos (index-XXXX.js) se acumulam.
//
// Uso: node portal-orfaos.mjs --slug <slug> [--apply] [--portal <pasta>] [--collection <pasta>]
//      node portal-orfaos.mjs --all [--apply]
import fs from "node:fs";
import path from "node:path";
import { args, locate, must, listFiles } from "./lib.mjs";

const opts = args();
const found = locate(opts);
const portal = must(found, "portal");
const collection = must(found, "collection");
const slugs = opts.all
  ? fs.readdirSync(path.join(portal, "public", "jogos"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  : [String(opts.slug || "")];
if (!slugs[0]) throw Error("Informe --slug <slug> ou --all.");

let total = 0;
for (const slug of slugs) {
  const source = path.join(collection, "jogos", slug, "web");
  const target = path.join(portal, "public", "jogos", slug);
  if (!fs.existsSync(source)) {
    console.log(`${slug}: sem jogos/${slug}/web na collection (jogo removido ou renomeado?) — revise à mão.`);
    continue;
  }
  const keep = new Set(listFiles(source));
  const orphans = listFiles(target).filter((f) => !keep.has(f));
  total += orphans.length;
  if (!orphans.length) {
    console.log(`${slug}: nenhum arquivo órfão.`);
    continue;
  }
  console.log(`${slug}: ${orphans.length} arquivo(s) órfão(s)${opts.apply ? " removidos" : ""}:`);
  for (const f of orphans) {
    console.log(`  public/jogos/${slug}/${f}`);
    if (opts.apply) fs.rmSync(path.join(target, f));
  }
  if (opts.apply) {
    // Remove pastas que ficaram vazias.
    const prune = (dir) => {
      for (const item of fs.readdirSync(dir, { withFileTypes: true }))
        if (item.isDirectory()) prune(path.join(dir, item.name));
      if (dir !== target && !fs.readdirSync(dir).length) fs.rmdirSync(dir);
    };
    prune(target);
  }
}
if (total && !opts.apply) console.log("\nRode de novo com --apply para remover.");
