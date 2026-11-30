// Capa do portal (cover.webp, 640×400, proporção 8:5) e favicon (64×64).
// Composição vetorial original; troque pelo visual do jogo, mantendo os tamanhos
// e os elementos importantes no centro (o card do portal pode cortar as bordas).
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const file = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const TITLE = "__TITLE__";
const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const star = (cx, cy, r, fill) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.5 : r;
    return `${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`;
  });
  return `<polygon points="${pts.join(" ")}" fill="${fill}"/>`;
};

const cover = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
  <defs>
    <radialGradient id="bg" cx="50%" cy="40%" r="75%">
      <stop offset="0" stop-color="#3b3380"/><stop offset="1" stop-color="#14122b"/>
    </radialGradient>
  </defs>
  <rect width="640" height="400" fill="url(#bg)"/>
  ${star(200, 150, 46, "#ffd84a")}${star(470, 110, 28, "#ffd84a")}${star(430, 250, 20, "#ffd84a")}
  <circle cx="320" cy="200" r="38" fill="#5ee6a8" stroke="#fff" stroke-width="8"/>
  <circle cx="140" cy="270" r="26" fill="#ff5468" stroke="#7a1022" stroke-width="5"/>
  <circle cx="520" cy="300" r="22" fill="#ff5468" stroke="#7a1022" stroke-width="5"/>
  <rect x="80" y="318" width="480" height="62" rx="14" fill="#14122b" opacity="0.8"/>
  <text x="320" y="362" font-family="Arial, Helvetica, sans-serif" font-size="38" font-weight="700"
    fill="#f6f4ff" text-anchor="middle">${escape(TITLE)}</text>
</svg>`;

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#14122b"/>
  ${star(32, 33, 24, "#ffd84a")}
</svg>`;

await mkdir(file("public"), { recursive: true });
await sharp(Buffer.from(cover)).resize(640, 400).webp({ quality: 86 }).toFile(file("cover.webp"));
await sharp(Buffer.from(favicon)).resize(64, 64).png().toFile(file("public/favicon.png"));
console.log("Capa 640×400 e favicon 64×64 gerados.");
