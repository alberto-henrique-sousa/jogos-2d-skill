import { defineConfig } from "vite";
import { phaserLocalTextures } from "./scripts/phaser-csp.mjs";

export default defineConfig({
  base: "./",
  plugins: [phaserLocalTextures()],
  build: {
    outDir: "web",
    emptyOutDir: true,
    target: "es2022",
    // Phaser fica num bundle só (~1,2 MB); sem divisão de código.
    chunkSizeWarningLimit: 1600,
  },
  server: {
    port: __DEV_PORT__,
    strictPort: true,
  },
  preview: {
    port: __PREVIEW_PORT__,
    strictPort: true,
  },
});
