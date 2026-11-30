// The extension runtime: the API behind every extension's ctx (api.ts). A lazy chunk of its own,
// fetched with the first extension that activates, so core carries none of it. It keeps the hook
// bus and the bridges from core's own events to hooks (hooks.ts), the commands (registered into
// core's table, host.ts), per-extension settings and storage (context.ts) and the on/off switches
// (registry.ts). This file activates extensions: built-in ones (run) and run-time ones (queue).
//
// Hooks core emits:  file:select  a file is selected in a listing (detail: {name, href, url} | null)
//                    pins:change  the pinned list changed
//                    theme:change dark on or off (detail: boolean)
//                    route:change history moved (popstate, hashchange)
// `?ext=debug` in the URL logs activations and hooks to the console.

import meta from "virtual:cd-ext-meta";
import type { Manifest, Module } from "./api";
import { match } from "./conditions";
import { makeCtx } from "./context";
import { add, bridges, hooks } from "./hooks";
import type { Host } from "./host";
import { choices, extra, H, log, on, setHost, ver } from "./registry";

/** host.ts: activate extension `id` with its loaded chunk */
export async function run(host: Host, id: string, m: Module, el?: Element) {
  setHost(host);
  bridges();
  if (on.has(id)) return;
  const ac = new AbortController();
  const ctx = makeCtx(id, el, ac);
  on.set(id, { ctx, m, ac });
  log("activate", id, el || "");
  try {
    await (m.activate || m.default)?.(ctx);
  } catch (e) {
    on.delete(id);
    ac.abort();
    throw e;
  }
  ver.value++;
}

/** Extensions that arrive at run time: window.CDE lists module URLs (pushed before or after core).
 *  Each module exports `id`, `manifest` (a Manifest; its state and hook conditions are honoured) and
 *  `activate(ctx)`, like a built-in one. */
export function queue(host: Host) {
  setHost(host);
  bridges();
  window.CDE ||= [];
  const q = window.CDE;
  const take = (url: string) =>
    import(/* @vite-ignore */ url)
      .then((x: Module & { id?: string; manifest?: Manifest }) => {
        const id = x.id;
        const mf = x.manifest;
        if (!id || !mf || meta[id] || extra[id]) return;
        extra[id] = mf;
        if (choices()[id] === 0 || (mf.default === false && choices()[id] !== 1)) {
          if (!mf.required) H.CD.disabledExtensions[id] = 1;
        }
        if (H.CD.disabledExtensions[id]) return ver.value++;
        const go = () => run(H, id, x).catch((e) => console.error(`[cd] extension ${id}`, e));
        for (const c of mf.activate)
          if (c.hook) add(hooks, c.hook, [id, () => on.has(id) || go()]);
          else if (!(c.press || c.hover || c.focus) && match(c, H.CD, H.r)) {
            go();
            break;
          }
        ver.value++;
      })
      .catch((e) => console.error("[cd] extension", url, e));
  for (const u of q.splice(0)) take(u);
  q.push = (...u: string[]) => {
    for (const x of u) take(x);
    return 0;
  };
}
