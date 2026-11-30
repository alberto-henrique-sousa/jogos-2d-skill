// Gera a entrega estática em web/: marca (capa e favicon), bundle do Vite e licenças.
import { copyFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

await import("./prepare-brand.mjs");

execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build"], {
  cwd: root,
  stdio: "inherit",
});

await mkdir(new URL("../web/licenses/", import.meta.url), { recursive: true });
await copyFile(
  new URL("../node_modules/phaser/LICENSE.md", import.meta.url),
  new URL("../web/licenses/phaser.txt", import.meta.url),
);
await copyFile(
  new URL("../node_modules/eventemitter3/LICENSE", import.meta.url),
  new URL("../web/licenses/eventemitter3.txt", import.meta.url),
);
await copyFile(
  new URL("../CREDITS.md", import.meta.url),
  new URL("../web/licenses/CREDITS.md", import.meta.url),
);
