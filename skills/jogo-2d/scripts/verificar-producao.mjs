#!/usr/bin/env node
// Confere o jogo publicado em produção depois do deploy: catálogo com o
// jogo e o mesmo sourceDigest do portal local, página do jogo, capa e todos os
// recursos referenciados pelo index.html, e a CSP no cabeçalho.
//
// Uso: node verificar-producao.mjs --slug <slug> [--site https://jogosdaquintaserie.com.br] [--portal <pasta>]
import { args, locate, loadCatalog, SITE } from "./lib.mjs";

const opts = args();
const site = String(opts.site || SITE).replace(/\/$/, "");
const slug = String(opts.slug || "");
if (!slug) throw Error("Informe --slug.");
const portal = locate(opts).portal;

const errors = [];
const get = async (url) => {
  const res = await fetch(url, { headers: { "Cache-Control": "no-cache", "User-Agent": "jogo-2d-skill-check" }, redirect: "follow" });
  return res;
};
const expect = async (url, type) => {
  const res = await get(url);
  const ctype = res.headers.get("content-type") || "";
  if (!res.ok) errors.push(`${res.status} ${url}`);
  else if (type && !ctype.includes(type)) errors.push(`${url}: Content-Type ${ctype}, esperado ${type}`);
  else console.log(`  ok ${res.status} ${url.replace(site, "")}`);
  return res;
};

console.log(`Verificando ${site} para ${slug}...`);
await expect(`${site}/health`);
await expect(`${site}/`, "text/html");
const catalog = await (await expect(`${site}/games.js`, "javascript")).text();
const remote = catalog.match(new RegExp(`"url":\\s*"/jogos/${slug}/"[\\s\\S]*?"sourceDigest":\\s*"([0-9a-f]+)"`));
if (!remote) errors.push(`games.js de produção não tem /jogos/${slug}/ (ou está sem sourceDigest)`);
else if (portal) {
  const { games } = await loadCatalog(portal);
  const local = games.find((g) => g.url === `/jogos/${slug}/`);
  if (local?.sourceDigest && local.sourceDigest !== remote[1])
    errors.push(`sourceDigest de produção (${remote[1].slice(0, 12)}) difere do portal local (${local.sourceDigest.slice(0, 12)}): deploy antigo ou cache`);
  else console.log(`  ok sourceDigest ${remote[1].slice(0, 12)} igual ao portal local`);
}
await expect(`${site}/assets/jogos/${slug}.webp`, "image/webp");
const page = await expect(`${site}/jogos/${slug}/`, "text/html");
const csp = page.headers.get("content-security-policy");
if (!csp) errors.push("página do jogo sem cabeçalho Content-Security-Policy");
const html = page.ok ? await page.text() : "";
for (const [, ref] of html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)) await expect(new URL(ref, `${site}/jogos/${slug}/`).href);
await expect(`${site}/jogar/?jogo=${encodeURIComponent(`/jogos/${slug}/`)}`, "text/html");

if (errors.length) {
  console.log(`\nFALHOU:\n- ${errors.join("\n- ")}`);
  process.exitCode = 1;
} else console.log("\nProdução ok.");
