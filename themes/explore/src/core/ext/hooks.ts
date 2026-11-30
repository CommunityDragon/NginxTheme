// The hook bus (runtime chunk only): ctx.hooks, the extensions a hook activates, and the bridges
// from core's own events to hooks.
import meta from "virtual:cd-ext-meta";
import type { Hook, Provider } from "./api";
import { d, H, log, on, safe } from "./registry";

export const hooks = new Map<string, [string, Hook][]>();
export const provs = new Map<string, [string, Provider][]>();

export const add = <T>(m: Map<string, [string, T][]>, k: string, v: [string, T]) => {
  const l = m.get(k) || [];
  l.push(v);
  m.set(k, l);
  return () => {
    const i = l.indexOf(v);
    if (i >= 0) l.splice(i, 1);
  };
};

// extensions a hook activates (manifest `hook`), not active yet: activated, then given the hook
const waiting = (name: string) =>
  Object.entries(meta)
    .filter(([x, m]) => m.hooks.includes(name) && !on.has(x) && !H.CD.disabledExtensions[x])
    .map(([x]) => x);
export function emit(name: string, detail?: unknown) {
  log("hook", name, detail);
  for (const [x, f] of [...(hooks.get(name) || [])]) safe(x, () => f(detail));
  for (const x of waiting(name))
    H.activate(x).then((ok) => {
      if (ok) for (const [y, f] of hooks.get(name) || []) if (y === x) safe(y, () => f(detail));
    });
}
export async function ask(name: string, ...args: unknown[]) {
  await Promise.all(waiting(name).map((x) => H.activate(x)));
  const rs = await Promise.allSettled((provs.get(name) || []).map(([, f]) => f(...args)));
  return rs.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
}

let wired = false;
export function bridges() {
  if (wired) return;
  wired = true;
  d.addEventListener("cd:sel", (e) => emit("file:select", (e as CustomEvent).detail));
  d.addEventListener("cd:pins", () => emit("pins:change"));
  const h = d.documentElement;
  let dark = h.classList.contains("dark");
  new MutationObserver(() => {
    const x = h.classList.contains("dark");
    if (x === dark) return;
    dark = x;
    emit("theme:change", x);
  }).observe(h, { attributes: true, attributeFilter: ["class"] });
  for (const ev of ["popstate", "hashchange"])
    addEventListener(ev, () => emit("route:change", location.href));
}
