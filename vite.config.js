import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const config = ({ mode }) => {
  return defineConfig({
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",
        workbox: {
          // public/search is the Seuss Search proxy page: it ships its own
          // runtime and service worker, so keep it out of the React precache
          // and never answer its navigations with the React app shell.
          globIgnores: ["search/**"],
          navigateFallbackDenylist: [/\/search(?:\/|$|\?)/],
        },
      }),
    ],
    base: "/win11React/",
    define: {
      "process.env.NODE_ENV": `"${mode}"`,
    },
    build: {
      outDir: "build",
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
