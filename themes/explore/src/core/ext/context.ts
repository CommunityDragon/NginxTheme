// An extension's ctx (api.ts Ctx; runtime chunk only): its settings, storage, commands and hooks,
// scoped to its id; its hooks and providers go when `ac` aborts.
import { type Signal, signal } from "@preact/signals-core";
import type { Ctx } from "./api";
import { add, ask, emit, hooks, provs } from "./hooks";
import { H, list, owner, parse, rows, set, ver } from "./registry";

export function makeCtx(id: string, el: Element | undefined, ac: AbortController): Ctx {
  const { CD } = H;
  const own = () => rows()[id]?.contributes;
  const sk = `cd.xs.${id}`;
  const sigs: Record<string, Signal> = {};
  const def = (k: string) => own()?.settings?.find((s) => s.key === k)?.default;
  const sig = <T>(k: string) => {
    let s = sigs[k];
    if (!s) {
      const v = parse<Record<string, unknown>>(CD.getStored(sk), {})[k];
      s = sigs[k] = signal(v === undefined ? def(k) : v);
      let first = 1;
      s.subscribe((x) => {
        if (first) {
          first = 0;
          return;
        }
        const o = parse<Record<string, unknown>>(CD.getStored(sk), {});
        if (x === def(k)) delete o[k];
        else o[k] = x;
        CD.setStored(sk, Object.keys(o).length ? JSON.stringify(o) : null);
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
      return v ? CD.format(s, v) : s;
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
      get: (k) => CD.getStored(`cd.x.${id}.${k}`),
      set: (k, v) => CD.setStored(`cd.x.${id}.${k}`, v),
    },
    fetch: (...a) => fetch(...a),
    navigate: (u) => location.assign(u),
    contributions: (kind) =>
      Object.entries(rows())
        .filter(([x]) => !CD.disabledExtensions[x])
        .flatMap(([x, m]) =>
          ((m.contributes[kind] || []) as object[]).map((c) => ({ ...c, ext: x })),
        ) as never,
    extensions: { list, set, version: ver },
    signal: ac.signal,
  };
}
