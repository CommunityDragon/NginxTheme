import { defineConfig } from "vite";
import theme from "./scripts/theme-plugin";

// Output (all of it is client-side, served from /.theme/ by the existing nginx config):
//   dist/nginx-before.html, dist/nginx-after.html  the two files fancyindex wraps around a listing
//   dist/v5/*                                       content-hashed JS, CSS, images and i18n scripts
export default defineConfig(({ mode }) => ({
  base: "/.theme/",
  esbuild: { jsx: "automatic", jsxImportSource: "preact" },
  plugins: [theme()],
  worker: { format: "es" },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2020",
    assetsDir: "v5",
    modulePreload: { polyfill: false },
    cssCodeSplit: true,
    minify: "terser",
    terserOptions: { compress: { passes: 2 }, format: { comments: false } },
    sourcemap: mode === "development",
    rollupOptions: {
      input: { core: "src/core/main.ts" },
      output: {
        entryFileNames: "v5/[name].[hash].js",
        chunkFileNames: "v5/[name].[hash].js",
        assetFileNames: "v5/[name].[hash][extname]",
      },
    },
  },
}));
