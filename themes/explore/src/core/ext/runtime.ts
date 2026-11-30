// The extension runtime: the API behind every extension's ctx (api.ts). A lazy chunk of its own,
// fetched with the first extension that activates, so core carries none of it. It keeps the hook
// bus and the bridges from core's own events to hooks (hooks.ts), the commands (registered into
// core's table, host.ts), per-extension settings and storage (context.ts) and the on/off switches
// (registry.ts). This file activates extensions: built-in ones (run) and run-time ones (queue).
//
// Hooks core emits:  file:select  a listing's file is selected (detail: {name, href, url} | null)
//                    pins:change  the pinned list changed
//                    theme:change dark on or off (detail: boolean)
//                    route:change history moved (popstate, hashchange)
// `?ext=debug` in the URL logs activations and hooks to the console.

import meta from "virtual:cd-ext-meta";
import type { Manifest, Module } from "./api";
import { match } from "./conditions";
import { makeContext } from "./context";
import { addEntry, hooks, startBridges } from "./hooks";
import type { Host } from "./host";
import {
  activeExtensions,
  coreHost,
  extensionsVersion,
  extraManifests,
  log,
  savedSwitches,
  setHost,
} from "./registry";

/** host.ts: activate extension `id` with its loaded chunk */
export async function run(host: Host, id: string, extensionModule: Module, element?: Element) {
  setHost(host);
  startBridges();
  if (activeExtensions.has(id)) return;
  const abortController = new AbortController();
  const ctx = makeContext(id, element, abortController);
  activeExtensions.set(id, { ctx, module: extensionModule, abortController });
  log("activate", id, element || "");
  try {
    await (extensionModule.activate || extensionModule.default)?.(ctx);
  } catch (e) {
    activeExtensions.delete(id);
    abortController.abort();
    throw e;
  }
  extensionsVersion.value++;
}

/** Extensions that arrive at run time: window.CDE lists module URLs (pushed before or after
 *  core). Each module exports `id`, `manifest` (a Manifest; its state and hook conditions are
 *  honoured) and `activate(ctx)`, like a built-in one. */
export function queue(host: Host) {
  setHost(host);
  startBridges();
  window.CDE ||= [];
  const pending = window.CDE;
  const load = (url: string) =>
    import(/* @vite-ignore */ url)
      .then((loaded: Module & { id?: string; manifest?: Manifest }) => {
        const id = loaded.id;
        const manifest = loaded.manifest;
        if (!id || !manifest || meta[id] || extraManifests[id]) return;
        extraManifests[id] = manifest;
        if (
          savedSwitches()[id] === 0 ||
          (manifest.default === false && savedSwitches()[id] !== 1)
        ) {
          if (!manifest.required) coreHost.CD.disabledExtensions[id] = 1;
        }
        if (coreHost.CD.disabledExtensions[id]) return extensionsVersion.value++;
        const startExtension = () =>
          run(coreHost, id, loaded).catch((e) => console.error(`[cd] extension ${id}`, e));
        for (const condition of manifest.activate)
          if (condition.hook)
            addEntry(hooks, condition.hook, [
              id,
              () => activeExtensions.has(id) || startExtension(),
            ]);
          else if (
            !(condition.press || condition.hover || condition.focus) &&
            match(condition, coreHost.CD, coreHost.route)
          ) {
            startExtension();
            break;
          }
        extensionsVersion.value++;
      })
      .catch((e) => console.error("[cd] extension", url, e));
  for (const url of pending.splice(0)) load(url);
  pending.push = (...urls: string[]) => {
    for (const url of urls) load(url);
    return 0;
  };
}
