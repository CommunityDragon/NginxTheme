// The extension runtime: the API behind every extension's ctx (api.ts). A lazy chunk of its own,
// fetched with the first extension that activates, so core carries none of it. It keeps the hook
// bus, the commands (registered into core's table, host.ts), per-extension settings and storage, the
// on/off switches, and the bridges from core's own events to hooks.
//
// Hooks core emits:  file:select  a file is selected in a listing (detail: {name, href, url} | null)
//                    pins:change  the pinned list changed
//                    theme:change dark on or off (detail: boolean)
//                    route:change history moved (popstate, hashchange)
// `?ext=debug` in the URL logs activations and hooks to the console.

import info from "virtual:cd-ext-info";
import meta from "virtual:cd-ext-meta";
import { type Signal, signal } from "@preact/signals-core";
import type { Ctx, ExtInfo, Hook, Manifest, Module, Provider } from "./api";
import { match } from "./conditions";
import type { Host } from "./host";

const d = document;
const dbg = /[?&]ext=debug\b/.test(location.search);
const log = (...a: unknown[]) => dbg && console.debug("[ext]", ...a);

/** active extensions, in activation order */
const on = new Map<string, { ctx: Ctx; m: Module; ac: AbortController }>();
const hooks = new Map<string, [string, Hook][]>();
const provs = new Map<string, [string, Provider][]>();
/** extensions that came at run time (window.CDE): their manifests */
const extra: Record<string, Manifest> = {};
/** command -> the extension that registered it */
const owner: Record<string, string> = {};
const ver = signal(0);
let H: Host;

const parse = <T>(s: string | null, v: T): T => {
  try {
    return s ? JSON.parse(s) : v;
  } catch {
    return v;
  }
};
const choices = () => parse<Record<string, 0 | 1>>(H.CD.get("cd.ext"), {});
const rows = () => {
  const o: Record<string, (typeof meta)[string]> = { ...meta };
  for (const [id, m] of Object.entries(extra))
    o[id] = {
      d: m.default !== false,
      q: !!m.required,
      c: m.contributes || {},
      h: [],
    };
  return o;
};

const safe = (id: string, f: () => unknown) => {
  try {
    return f();
  } catch (e) {
    console.error(`[cd] extension ${id}`, e);
  }
};
const add = <T>(m: Map<string, [string, T][]>, k: string, v: [string, T]) => {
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
    .filter(([x, m]) => m.h.includes(name) && !on.has(x) && !H.CD.xo[x])
    .map(([x]) => x);
function emit(name: string, detail?: unknown) {
  log("hook", name, detail);
  for (const [x, f] of [...(hooks.get(name) || [])]) safe(x, () => f(detail));
  for (const x of waiting(name))
    H.activate(x).then((ok) => {
      if (ok)
        for (const [y, f] of hooks.get(name) || [])
          if (y === x) safe(y, () => f(detail));
    });
}
async function ask(name: string, ...args: unknown[]) {
  await Promise.all(waiting(name).map((x) => H.activate(x)));
  const rs = await Promise.allSettled(
    (provs.get(name) || []).map(([, f]) => f(...args)),
  );
  return rs.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
}

function list(): ExtInfo[] {
  const u = choices();
  return Object.entries(rows()).map(([id, m]) => {
    const [name, description] = info[id] || [
      extra[id]?.name || id,
      extra[id]?.description || "",
    ];
    return {
      id,
      name: H.CD.t(`ext.${id}.name`, name),
      description: H.CD.t(`ext.${id}.description`, description),
      on: !H.CD.xo[id],
      want: m.q || (u[id] == null ? m.d : u[id] === 1),
      required: m.q,
      live: !!on.get(id)?.m.deactivate,
      game: !!m.g,
    };
  });
}
function set(id: string, want: boolean) {
  const m = rows()[id];
  if (!m || m.q) return;
  const u = choices();
  if (want === m.d) delete u[id];
  else u[id] = want ? 1 : 0;
  H.CD.set("cd.ext", Object.keys(u).length ? JSON.stringify(u) : null);
  // live off: the extension undoes itself; its triggers in core stop, and CSS hides them (x-<id>)
  const a = on.get(id);
  if (!want && a?.m.deactivate) {
    safe(id, () => a.m.deactivate?.(a.ctx));
    a.ac.abort();
    on.delete(id);
    H.CD.xo[id] = 1;
    d.documentElement.classList.add(`x-${id}`);
    for (const c in owner) if (owner[c] === id) delete H.cmds[c];
    log("off", id);
  }
  ver.value++;
}

function makeCtx(
  id: string,
  el: Element | undefined,
  ac: AbortController,
): Ctx {
  const { CD } = H;
  const own = () => rows()[id]?.c;
  const sk = `cd.xs.${id}`;
  const sigs: Record<string, Signal> = {};
  const def = (k: string) => own()?.settings?.find((s) => s.key === k)?.default;
  const sig = <T>(k: string) => {
    let s = sigs[k];
    if (!s) {
      const v = parse<Record<string, unknown>>(CD.get(sk), {})[k];
      s = sigs[k] = signal(v === undefined ? def(k) : v);
      let first = 1;
      s.subscribe((x) => {
        if (first) {
          first = 0;
          return;
        }
        const o = parse<Record<string, unknown>>(CD.get(sk), {});
        if (x === def(k)) delete o[k];
        else o[k] = x;
        CD.set(sk, Object.keys(o).length ? JSON.stringify(o) : null);
      });
    }
    return s as Signal<T>;
  };
  const off = (f: () => void) => ac.signal.addEventListener("abort", f);
  return {
    id,
    CD,
    route: H.r,
    el,
    toast: H.toast,
    t: (k, en, v) => {
      const s = CD.t(k, en);
      return v ? CD.f(s, v) : s;
    },
    hooks: {
      on: (n, f) => {
        const u = add(hooks, n, [id, f]);
        off(u);
        return u;
      },
      emit,
      provide: (n, f) => off(add(provs, n, [id, f])),
      ask,
    },
    commands: {
      register: (c, f) => {
        owner[c] = id;
        H.cmds[c] = f;
      },
      run: (c, e) => H.run(c, e),
    },
    settings: {
      get: (k) => sig(k).value as never,
      set: (k, v) => {
        sig(k).value = v;
      },
      signal: sig,
    },
    storage: {
      get: (k) => CD.get(`cd.x.${id}.${k}`),
      set: (k, v) => CD.set(`cd.x.${id}.${k}`, v),
    },
    fetch: (...a) => fetch(...a),
    navigate: (u) => location.assign(u),
    contributions: (kind) =>
      Object.entries(rows())
        .filter(([x]) => !CD.xo[x])
        .flatMap(([x, m]) =>
          ((m.c[kind] || []) as object[]).map((c) => ({ ...c, ext: x })),
        ) as never,
    extensions: { list, set, version: ver },
    signal: ac.signal,
  };
}

let wired = false;
function bridges() {
  if (wired) return;
  wired = true;
  d.addEventListener("cd:sel", (e) =>
    emit("file:select", (e as CustomEvent).detail),
  );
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

/** host.ts: activate extension `id` with its loaded chunk */
export async function run(host: Host, id: string, m: Module, el?: Element) {
  H = host;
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
  H = host;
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
        if (
          choices()[id] === 0 ||
          (mf.default === false && choices()[id] !== 1)
        ) {
          if (!mf.required) H.CD.xo[id] = 1;
        }
        if (H.CD.xo[id]) return ver.value++;
        const go = () =>
          run(H, id, x).catch((e) => console.error(`[cd] extension ${id}`, e));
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
