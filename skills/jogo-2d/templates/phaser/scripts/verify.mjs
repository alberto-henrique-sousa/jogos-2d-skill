// Verifica o contrato de entrega da coleção e a sincronia de web/ com public/.
import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = new URL("../", import.meta.url);
const game = JSON.parse(await readFile(new URL("game.json", root), "utf8"));
const pkg = JSON.parse(await readFile(new URL("package.json", root), "utf8"));
assert.equal(game.id, basename(fileURLToPath(root)), "id do game.json deve ser o nome da pasta");
assert.match(game.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
assert.equal(game.version, pkg.version, "versão do game.json diferente do package.json");
assert.equal(game.engine, "js");
assert.ok(["draft", "ready"].includes(game.status));
assert.ok(["arcade", "acao", "puzzle", "casual"].includes(game.genre));
assert.ok(game.description.length <= 160, "descrição acima de 160 caracteres");
for (const field of ["title", "description", "imageAlt", "developer"]) assert.ok(game[field]?.trim(), `game.json sem ${field}`);
for (const name of ["README.md", "CHANGELOG.md", "CREDITS.md", "web/index.html", "web/licenses/phaser.txt", "web/licenses/CREDITS.md"])
  await access(new URL(name, root));

const cover = await sharp(fileURLToPath(new URL("cover.webp", root))).metadata();
assert.equal(cover.format, "webp");
assert.equal(cover.width, 640);
assert.equal(cover.height, 400);
const favicon = await sharp(fileURLToPath(new URL("public/favicon.png", root))).metadata();
assert.equal(favicon.width, 64);
assert.equal(favicon.height, 64);

// Tudo o que está em public/ precisa estar igual em web/ (build atualizado).
for (const name of await readdir(new URL("public/", root), { recursive: true })) {
  const source = new URL(`public/${name.replaceAll("\\", "/")}`, root);
  let data;
  try {
    data = await readFile(source);
  } catch {
    continue; // pasta
  }
  const built = await readFile(new URL(`web/${name.replaceAll("\\", "/")}`, root)).catch(() => null);
  assert.ok(built?.equals(data), `Entrega desatualizada: ${name}. Rode npm run build.`);
}

const html = await readFile(new URL("web/index.html", root), "utf8");
for (const [, content] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))
  assert.equal(content.trim(), "", "O build deve usar scripts externos (CSP).");
assert.ok(!/\sstyle="/i.test(html), "Sem estilos inline no HTML (CSP).");
for (const [, asset] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  assert.ok(asset.startsWith("./"), `Caminho não relativo: ${asset}`);
  await access(new URL(asset, new URL("web/", root)));
}
for (const file of (await readdir(new URL("web/assets/", root))).filter((f) => f.endsWith(".js"))) {
  const code = await readFile(new URL(`web/assets/${file}`, root), "utf8");
  assert.ok(!code.includes("data:image/png;base64"), "Texturas data: violariam a CSP de imagens.");
  assert.ok(!code.includes("window.__game"), "Gancho de depuração não pode ir para o build.");
}
console.log(`Contrato validado: ${game.id} ${game.version} (${game.status}), capa 640×400, favicon e entrega web/.`);
