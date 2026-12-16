import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "render",
  publicDir: "../public",
  plugins: [react()],
  css: { postcss: { plugins: [] } },
  build: {
    outDir: "../dist/render",
    emptyOutDir: true,
  },
});
