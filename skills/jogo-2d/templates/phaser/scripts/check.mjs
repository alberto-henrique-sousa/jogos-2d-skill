// Verifica a sintaxe de todos os fontes JS do projeto com `node --check`.
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const files = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.(m?js|cjs)$/.test(entry.name)) files.push(path);
  }
};
for (const dir of ["src", "scripts", "tests"]) walk(dir);
files.push("vite.config.js");
for (const file of files) execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
console.log(`Sintaxe verificada em ${files.length} arquivos.`);
