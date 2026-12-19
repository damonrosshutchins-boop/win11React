import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const config = ({ mode }) => {
  return defineConfig({
    plugins: [
      react(),
      VitePWA({
        strategies: "injectManifest",
        srcDir: "src",
        filename: "sw.js",
        registerType: "autoUpdate",
        injectManifest: {
          // public/search is the Seuss Search proxy page: it ships its own
          // runtime and service worker, so keep it out of the React precache
          // and never answer its navigations with the React app shell.
          globPatterns: ["**/*.{js,css,html,webmanifest}"],
          globIgnores: ["search/**"],
        },
      }),
    ],
    base: "/win11React/",
    define: {
      "process.env.NODE_ENV": `"${mode}"`,
    },
    build: {
      outDir: "build",
      // src/sw.js is bundled by vite-plugin-pwa, not as a page entry.
      rollupOptions: {
        output: {
          manualChunks: (id) => {
            return "vendor";
          },
        },
      },
    },
  });
};

export default config;
