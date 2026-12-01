// The extension runtime: the API behind every extension's ctx (api.ts). A lazy chunk of its own,
// fetched with the first extension that activates, so core carries none of it. It keeps the hook
// bus and the bridges from core's own events to hooks (hooks.ts), the commands (registered into
// core's table, host.ts), per-extension settings and storage (context.ts) and the on/off switches
// (registry.ts). This file activates extensions: built-in ones (run) and run-time ones (queue).
// The hooks core emits, and every other hook and document event, are declared in lib/events.ts.
// `?ext=debug` in the URL logs activations and hooks to the console.

import type { Manifest, Module } from "./api";
import { match } from "./conditions";
import { makeContext } from "./context";
import { addEntry, hooks, startBridges } from "./hooks";
import type { Host } from "./host";
import {
  activeExtensions,
  coreHost,
  extensionRows,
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
  // turned off while its chunk loaded (a live one), or a hook it waits for came after that
  if (activeExtensions.has(id) || host.CD.disabledExtensions[id]) {
    return;
  }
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
 *  honoured; its places rank 500-899) and `activate(ctx)`, like a built-in one. */
export function queue(host: Host) {
  setHost(host);
  startBridges();
  window.CDE ||= [];
  const pending = window.CDE;
  for (const url of pending.splice(0)) {
    loadExtension(url);
  }
  pending.push = (...urls: string[]) => {
    for (const url of urls) {
      loadExtension(url);
    }
    return 0;
  };
}

type RunTimeModule = Module & { id?: string; manifest?: Manifest };

function loadExtension(url: string) {
  import(/* @vite-ignore */ url)
    .then((loaded: RunTimeModule) => addExtension(loaded))
    .catch((e) => console.error("[cd] extension", url, e));
}

/** lists a run-time extension, then leaves it off, or arms its conditions */
function addExtension(loaded: RunTimeModule) {
  const { id, manifest } = loaded;
  if (!id || !manifest || extensionRows()[id] !== undefined) {
    return;
  }
  // written for another version of the API (api.ts): its ctx would not be what it expects
  if (manifest.api !== undefined && manifest.api !== 1) {
    console.error(`[cd] extension ${id}: api ${manifest.api}, this page has 1`);
    return;
  }
  extraManifests[id] = manifest;
  if (isSwitchedOff(id, manifest) && !manifest.required) {
    coreHost().CD.disabledExtensions[id] = 1;
  }
  if (coreHost().CD.disabledExtensions[id] !== 1) {
    armConditions(id, loaded, manifest);
  }
  extensionsVersion.value++;
}

/** off by the visitor's switch, or by the manifest's default when there is none */
function isSwitchedOff(id: string, manifest: Manifest) {
  const saved = savedSwitches()[id];
  return saved === 0 || (manifest.default === false && saved !== 1);
}

/** hook conditions wait for their hook; the first load condition that matches starts it now
 *  (press, hover and focus conditions are core's to watch) */
function armConditions(id: string, loaded: RunTimeModule, manifest: Manifest) {
  const start = () =>
    run(coreHost(), id, loaded).catch((e) => console.error(`[cd] extension ${id}`, e));
  for (const condition of manifest.activate) {
    if (condition.hook) {
      addEntry(hooks, condition.hook, [id, () => activeExtensions.has(id) || start()]);
      continue;
    }
    const waitsForInput = Boolean(condition.press || condition.hover || condition.focus);
    if (!waitsForInput && match(condition, coreHost().CD, coreHost().route)) {
      start();
      break;
    }
  }
}
