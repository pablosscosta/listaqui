/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Django serves the build: index.html from dist/ and assets from dist/static/ under /static/.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    assetsDir: "static/assets",
    emptyOutDir: true,
  },
  server: {
    // Keeps the browser's Host (changeOrigin: false): Django's CSRF check compares the Origin
    // header with the Host, and the string shorthand would rewrite it to 127.0.0.1:8000.
    proxy: {
      "/api": { target: "http://127.0.0.1:8000", changeOrigin: false },
      "/admin": { target: "http://127.0.0.1:8000", changeOrigin: false },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/main.tsx", "src/test/**", "src/**/*.d.ts"],
      thresholds: { lines: 70, functions: 70, branches: 70, statements: 70 },
    },
  },
});
