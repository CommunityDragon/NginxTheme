import { defineConfig, type Plugin } from "vite";
import theme from "./tooling/plugin";
import { CORE_ENTRY } from "./tooling/plugin/common";

// Vite's dynamic-import helper ships CSP nonces, preload-error events and allSettled bookkeeping
// in core.js, on the critical path. This one keeps what the theme uses: an extension's CSS is in
// place before it activates (an error resolves too, so a missing sheet never blocks it), and its JS
// deps are fetched in parallel with the chunk. What the page has already is left where it is: the core
// sheet a second time, after an extension's, would win over it. A failed import stays failed for its
// URL (Safari even keeps the failure across a reload), so it is retried once under a fresh one.
const preload = (): Plugin => ({
  name: "cd-preload",
  enforce: "pre",
  apply: "build",
  load(id) {
    if (id !== "\0vite/preload-helper.js") {
      return;
    }
    return {
      code: `const s={};export const __vitePreload=(f,d)=>Promise.all((d||[]).map(h=>{if(s[h=${JSON.stringify("/.theme/")}+h]||document.querySelector('link[href="'+h+'"]'))return;s[h]=1;const l=document.createElement("link"),c=h.endsWith(".css");l.rel=c?"stylesheet":"modulepreload";l.href=h;document.head.appendChild(l);if(c)return new Promise(r=>{l.onload=l.onerror=r})})).then(f).catch(e=>{const m=/import\\(["'\`]([^"'\`]+)/.exec(String(f));if(!m)throw e;return import(/* @vite-ignore */new URL(m[1],import.meta.url)+"?"+Date.now())})`,
      moduleSideEffects: false,
    };
  },
});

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
