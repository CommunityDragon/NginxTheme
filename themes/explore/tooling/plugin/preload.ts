// How a chunk that is imported later gets its styles and its other chunks.
import type { Plugin } from "vite";
import { BASE } from "./common";

// Vite's dynamic-import helper ships CSP nonces, preload-error events and allSettled bookkeeping
// in core.js, on the critical path. This one keeps what the theme uses: an extension's CSS is in
// place before it activates (an error resolves too, so a missing sheet never blocks it), and its JS
// deps are fetched in parallel with the chunk. What the page has already is left where it is: the core
// sheet a second time, after an extension's, would win over it. A failed import stays failed for its
// URL (Safari even keeps the failure across a reload), so it is retried once under a fresh one.
export const preload = (): Plugin => ({
  name: "cd-preload",
  enforce: "pre",
  apply: "build",
  load(id) {
    if (id !== "\0vite/preload-helper.js") {
      return;
    }
    return {
      code: `const s={};export const __vitePreload=(f,d)=>Promise.all((d||[]).map(h=>{if(s[h=${JSON.stringify(BASE)}+h]||document.querySelector('link[href="'+h+'"]'))return;s[h]=1;const l=document.createElement("link"),c=h.endsWith(".css");l.rel=c?"stylesheet":"modulepreload";l.href=h;document.head.appendChild(l);if(c)return new Promise(r=>{l.onload=l.onerror=r})})).then(f).catch(e=>{const m=/import\\(["'\`]([^"'\`]+)/.exec(String(f));if(!m)throw e;return import(/* @vite-ignore */new URL(m[1],import.meta.url)+"?"+Date.now())})`,
      moduleSideEffects: false,
    };
  },
});
