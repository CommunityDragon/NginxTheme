import { defineConfig } from "vite";
import theme from "./tooling/plugin";
import { CORE_ENTRY } from "./tooling/plugin/common";
import { preload } from "./tooling/plugin/preload";

// Output (all of it is client-side, served from /.theme/ by the existing nginx config):
//   dist/nginx-before.html, dist/nginx-after.html  the two files fancyindex wraps around a listing
//   dist/header.html, dist/footer.html             the same two, under the names the vhost uses
//   dist/home.html, dist/pages/index.html          home (the vhost reads the first name for now)
//   dist/404.html, dist/500.html                   the status pages (nginx's error_page)
//   dist/pages.json                                every page file, for the deploy
//   dist/v5/*                                       content-hashed JS, CSS, images and i18n scripts
export default defineConfig(({ mode }) => ({
  base: "/.theme/",
  esbuild: { jsx: "automatic", jsxImportSource: "preact" },
  plugins: [preload(), theme()],
  worker: { format: "es" },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2020",
    assetsDir: "v5",
    modulePreload: { polyfill: false },
    cssCodeSplit: true,
    // the dev server builds all of it again after every change: in a third of the time without this
    minify: mode === "development" ? false : "terser",
    terserOptions: { compress: { passes: 2 }, format: { comments: false } },
    sourcemap: mode === "development",
    rollupOptions: {
      input: { core: CORE_ENTRY },
      output: {
        entryFileNames: "v5/[name].[hash:6].js",
        // 8, not 6: Rollup's hash placeholders cap 6-character hashes at 64 chunks, and every
        // language adds four (its view words and the bin, cdn and docs extension dictionaries)
        chunkFileNames: "v5/[name].[hash:8].js",
        assetFileNames: "v5/[name].[hash:6][extname]",
        // preact in one file with its JSX runtime: the extension runtime imports preact without
        // JSX, which would otherwise split preact into a file of its own (a request more per page)
        manualChunks: (id) =>
          /\/node_modules\/preact\/(dist|jsx-runtime)\//.test(id) ? "preact" : undefined,
      },
      // a cycle between modules can run one before its dependencies are initialized
      onwarn(warning, warn) {
        if (warning.code === "CIRCULAR_DEPENDENCY") {
          throw new Error(warning.message);
        }
        warn(warning);
      },
    },
  },
}));
