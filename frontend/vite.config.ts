/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const PAPER = "#FBF7EF"; // --color-paper (docs/marca.md)

// Django serves the build: index.html from dist/ and assets from dist/static/ under /static/.
// sw.js and manifest.webmanifest stay at the root of dist/, served by Django at the site root, so
// the service worker controls every page (ADR 0007, spec 0005).
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      // Registered by main.tsx, only in the build.
      injectRegister: false,
      manifest: {
        name: "Listaqui",
        short_name: "Listaqui",
        description:
          "Lista de compras compartilhada pela casa, com lista do mês, lista de urgentes e aviso de quem vai comprar cada item.",
        lang: "pt-BR",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: PAPER,
        theme_color: PAPER,
        icons: [
          { src: "/static/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/static/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "/static/icons/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      // The glob below already takes the icons; listing them twice would repeat them.
      includeManifestIcons: false,
      injectManifest: {
        // woff2 is enough: every browser that runs a service worker reads it.
        globPatterns: ["**/*.{js,css,html,woff2,png,svg}"],
        // Only link previews read this image; the app never shows it, so phones do not download it.
        // The /sobre/ (spec 0006) and /privacidade/ (issue #13) pages are read online, not part of
        // the app. Their CSS is named after the inputs below; renaming one means changing this glob.
        globIgnores: [
          "static/og-image.png",
          "sobre/**",
          "static/assets/sobre-*.css",
          "privacidade/**",
          "static/assets/privacidade-*.css",
        ],
      },
    }),
  ],
  build: {
    outDir: "dist",
    assetsDir: "static/assets",
    emptyOutDir: true,
    // Three pages: the app, the presentation page at /sobre/ (spec 0006) and the privacy notice at
    // /privacidade/ (issue #13). The last two are HTML and CSS only and share no JavaScript with it.
    rolldownOptions: {
      input: {
        index: fileURLToPath(new URL("./index.html", import.meta.url)),
        sobre: fileURLToPath(new URL("./sobre/index.html", import.meta.url)),
        privacidade: fileURLToPath(new URL("./privacidade/index.html", import.meta.url)),
      },
    },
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
      // sw.ts runs only in the browser's service worker; its logic lives in src/pwa, tested.
      exclude: ["src/main.tsx", "src/sw.ts", "src/test/**", "src/**/*.d.ts"],
      thresholds: { lines: 70, functions: 70, branches: 70, statements: 70 },
    },
  },
});
