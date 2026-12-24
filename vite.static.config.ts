import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * Client-only bundle for Capacitor and the desktop shell.
 * Relative `./assets/` so a WebView or file:// window is not a blank page.
 * The live preview keeps using vite.config.ts (port 8080).
 */
export default defineConfig({
  base: "./",
  publicDir: "public",
  plugins: [tailwindcss(), react()],
  resolve: {
    tsconfigPaths: true,
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsDir: "assets",
    manifest: true,
    rollupOptions: {
      input: fileURLToPath(new URL("./src/spa.tsx", import.meta.url)),
    },
  },
  preview: {
    host: "127.0.0.1",
    port: 8099,
    strictPort: true,
  },
});
