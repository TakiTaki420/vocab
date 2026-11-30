import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// `npm run build` -> normal static site in dist/ (host anywhere: GitHub Pages, Netlify, Vercel).
// `npm run build:single` -> one self-contained dist-single/index.html you can send or open directly.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: mode === "single" ? [react(), viteSingleFile()] : [react()],
  build: { outDir: mode === "single" ? "dist-single" : "dist" },
}));
