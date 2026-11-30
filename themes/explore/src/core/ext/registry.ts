// The runtime's state (runtime chunk only, one instance): the active extensions, the ones that came
// at run time, who registered each command, core's host, and the on/off switches settings shows.
import info from "virtual:cd-ext-info";
import meta from "virtual:cd-ext-meta";
import { signal } from "@preact/signals-core";
import type { Ctx, ExtInfo, Manifest, Module } from "./api";
import type { Host } from "./host";

export const d = document;
const dbg = /[?&]ext=debug\b/.test(location.search);
export const log = (...a: unknown[]) => dbg && console.debug("[ext]", ...a);

/** active extensions, in activation order */
export const on = new Map<string, { ctx: Ctx; m: Module; ac: AbortController }>();
/** extensions that came at run time (window.CDE): their manifests */
export const extra: Record<string, Manifest> = {};
/** command -> the extension that registered it */
export const owner: Record<string, string> = {};
export const ver = signal(0);
export let H: Host;
/** run() and queue() hand over core's host before anything else */
export const setHost = (host: Host) => {
  H = host;
};

export const parse = <T>(s: string | null, v: T): T => {
  try {
    return s ? JSON.parse(s) : v;
  } catch {
    return v;
  }
};
export const choices = () => parse<Record<string, 0 | 1>>(H.CD.getStored("cd.ext"), {});
export const rows = () => {
  const o: Record<string, (typeof meta)[string]> = { ...meta };
  for (const [id, m] of Object.entries(extra))
    o[id] = {
      isDefault: m.default !== false,
      isRequired: !!m.required,
      contributes: m.contributes || {},
      hooks: [],
    };
  return o;
};

export const safe = (id: string, f: () => unknown) => {
  try {
    return f();
  } catch (e) {
    console.error(`[cd] extension ${id}`, e);
  }
};

export function list(): ExtInfo[] {
  const u = choices();
  return Object.entries(rows()).map(([id, m]) => {
    const [name, description] = info[id] || [extra[id]?.name || id, extra[id]?.description || ""];
    return {
      id,
      name: H.CD.t(`ext.${id}.name`, name),
      description: H.CD.t(`ext.${id}.description`, description),
      on: !H.CD.disabledExtensions[id],
      want: m.isRequired || (u[id] == null ? m.isDefault : u[id] === 1),
      required: m.isRequired,
      live: !!on.get(id)?.m.deactivate,
      game: !!m.isGame,
    };
  });
}
export function set(id: string, want: boolean) {
  const m = rows()[id];
  if (!m || m.isRequired) return;
  const u = choices();
  if (want === m.isDefault) delete u[id];
  else u[id] = want ? 1 : 0;
  H.CD.setStored("cd.ext", Object.keys(u).length ? JSON.stringify(u) : null);
  // live off: the extension undoes itself; its triggers in core stop, and CSS hides them (x-<id>)
  const a = on.get(id);
  if (!want && a?.m.deactivate) {
    safe(id, () => a.m.deactivate?.(a.ctx));
    a.ac.abort();
    on.delete(id);
    H.CD.disabledExtensions[id] = 1;
    d.documentElement.classList.add(`x-${id}`);
    for (const c in owner) if (owner[c] === id) delete H.cmds[c];
    log("off", id);
  }
  ver.value++;
}
