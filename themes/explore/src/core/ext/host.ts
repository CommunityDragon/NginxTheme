// The extension host: part of core, so on every page, and kept small. It knows the extensions only
// through the tables the build compiled from their manifests (scripts/ext.ts, virtual:cd-ext): when
// to activate or prefetch each one (T), their commands (K), the keys that run them (Y) and their
// load-failure messages (F). Activating one fetches its chunk, the runtime (./runtime.ts: the API
// behind ctx) and, on a non-English page, the lazy dictionary, then hands the chunk to the runtime.
//
// Triggers (one delegated listener per event type, for elements added later too):
//   press  pointerdown, Enter or Space starts activating; the click is held and replayed on the
//          element once the extension is active (or failed: then the element's native behaviour,
//          a link or a popover, still happens). With a command (`run`) every click runs it instead.
//   hover  the pointer over it;  focus  focus inside it
// An extension the user turned off (CD.xo, decided by the boot script) is never loaded.
import { F, K, T, Y } from "virtual:cd-ext";
import type { Route } from "../route";
import type { Module } from "./api";

type Cmd = (e?: Event, from?: Element | null) => void;
/** what the runtime gets from core */
export interface Host {
  CD: CDGlobal;
  r: Route;
  toast(msg: string, ms?: number): void;
  /** registered commands */
  cmds: Record<string, Cmd>;
  activate(id: string, el?: Element): Promise<boolean>;
  run(c: string, e?: Event): void;
}

const d = document;
const mods = import.meta.glob<Module>("../../extensions/*/index.{ts,tsx}");
const chunk: Record<string, () => Promise<Module>> = {};
for (const p in mods) chunk[p.split("/")[3]] = mods[p];

// non-English: the strings only extensions use live in a lazy dictionary (CD.X, see theme-plugin.ts),
// fetched as soon as core runs and merged into CD.L before any extension activates. It also holds the
// menus' descriptions, which the shell keeps hidden (class xl, boot/i18n.ts) until they are here.
let lx: Promise<unknown> | undefined;
export const lazyDict = (CD: CDGlobal) => {
  if (CD.X && CD.L && !lx)
    lx = import(/* @vite-ignore */ CD.X)
      .then((m: { default: Record<string, string> }) => {
        Object.assign(CD.L as object, m.default);
        for (const id of ["ppop", "lpop"]) {
          const e = d.getElementById(id);
          if (e) CD.tr?.(e);
        }
      })
      .catch(() => {})
      .finally(() => d.documentElement.classList.remove("xl"));
  return lx;
};

const idle = (f: () => void) =>
  "requestIdleCallback" in window
    ? requestIdleCallback(f, { timeout: 3000 })
    : setTimeout(f, 300);
const RL = "cd.rl";

export function start(CD: CDGlobal, r: Route, toast: Host["toast"]): void {
  const act: Record<string, Promise<boolean>> = {};
  const cmds: Record<string, Cmd> = {};
  const wait: Record<string, 1> = {};
  // interaction rows still waiting for their element
  let live = T.filter((t) => t[1] & 6 && !CD.xo[t[0]]);
  const drop = (id: string, pf: number) => {
    live = live.filter((t) => t[0] !== id || (pf ? !(t[1] & 8) : !!t[4]));
  };
  const pre = (id: string) => {
    drop(id, 8);
    chunk[id]?.().catch(() => {});
  };
  const activate = (id: string, el?: Element) => {
    if (CD.xo[id] || !chunk[id]) return Promise.resolve(false);
    act[id] ||= Promise.all([chunk[id](), import("./runtime"), lazyDict(CD)])
      .then(([m, rt]) => rt.run(host, id, m, el))
      .then(
        () => {
          drop(id, 0);
          return true;
        },
        (e) => {
          delete act[id];
          console.error(`[cd] extension ${id}`, e);
          return false;
        },
      );
    return act[id];
  };
  // a press or command whose extension did not load, not even under a fresh URL (vite.config.ts).
  // Server unreachable: say so (the next press tries again; the string is in the blocking
  // dictionary, so it is there offline). Reachable: most likely a deploy replaced this build's
  // files, so reload (once per tab), and run the command again on the fresh page.
  const fail = (id: string, c: string | 0, el?: Element | null) =>
    fetch(import.meta.url, { method: "HEAD", cache: "no-store" })
      .then(() => {
        if (sessionStorage[RL]) throw 0;
        sessionStorage[RL] = c || 1;
        location.reload();
      })
      .catch(() => {
        (el as HTMLElement | null)?.focus?.();
        toast(
          CD.t(
            `${id}.loadFail`,
            F[id] ||
              "This could not load. Check your connection and try again.",
          ),
          4e3,
        );
      });
  const run = (c: string, e?: Event, el?: Element | null) => {
    const k = K[c];
    if (!k) return;
    e?.preventDefault();
    const from = el || d.activeElement;
    if (cmds[c]) return cmds[c](e, from);
    const [id, inp] = k;
    if (wait[c] || CD.xo[id]) return;
    wait[c] = 1;
    // a command that opens a text field: iOS raises the keyboard only for a focus() inside the tap
    // itself, so a stand-in field takes it now and hands it (and anything typed) over once the
    // extension is here (main.css makes it 16px on touch screens, so iOS does not zoom). Focused
    // (unseen) meanwhile: named, and busy, for a screen reader.
    const px = inp ? d.createElement("input") : null;
    if (px) {
      px.setAttribute("aria-label", CD.t(`${id}.label`, id));
      px.setAttribute("aria-busy", "true");
      px.style.cssText = "position:fixed;top:0;width:1px;opacity:0";
      d.body.append(px);
      px.focus({ preventScroll: true });
    }
    activate(id).then(() => {
      delete wait[c];
      if (cmds[c]) cmds[c](e, from);
      px?.remove();
      if (!cmds[c]) fail(id, c, from);
    });
  };
  const host: Host = { CD, r, toast, cmds, activate, run };

  for (const [id, k, p, a] of T) {
    if (k & 6 || CD.xo[id] || (p && !p(CD, r))) continue;
    const go = () => (k & 8 ? pre(id) : activate(id));
    const later = () => (a ? setTimeout(go, a as number) : go());
    if (k & 1) idle(later);
    else later();
  }
  lazyDict(CD);
  if (window.CDE?.length) import("./runtime").then((rt) => rt.queue(host));

  // the rows of one trigger kind (2 press, 3 hover, 4 focus) whose element the event is in
  const hits = (e: Event, kind: number) => {
    const t = e.target as Element | null;
    const out: [(typeof T)[number], Element][] = [];
    for (const w of live)
      if ((w[1] & 7) === kind) {
        const el = t?.closest?.(w[3] as string);
        if (el && (!w[2] || w[2](CD, r))) out.push([w, el]);
      }
    return out;
  };
  let rp = 0; // replaying a held click
  const press = (e: Event) => {
    for (const [[id, k], el] of hits(e, 2)) k & 8 ? pre(id) : activate(id, el);
  };
  d.addEventListener("pointerdown", press, { passive: true });
  d.addEventListener("click", (e) => {
    // a click that opens a new tab or window is the browser's
    if (rp || e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    for (const [[id, k, , , c], el] of hits(e, 2)) {
      if (k & 8) pre(id);
      else if (c) run(c, e, el);
      else {
        e.preventDefault();
        activate(id, el).then((ok) => {
          rp = 1;
          el.dispatchEvent(new MouseEvent("click", e));
          rp = 0;
          if (!ok) fail(id, 0, el);
        });
      }
    }
  });
  for (const [ev, kind] of [
    ["pointerover", 3],
    ["focusin", 4],
  ] as const)
    d.addEventListener(
      ev,
      (e) => {
        for (const [[id, k], el] of hits(e, kind))
          k & 8 ? pre(id) : activate(id, el);
      },
      { passive: true },
    );
  d.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") press(e);
    // core's own keys come first (main.ts: "/" filters a folder)
    if (e.defaultPrevented || e.altKey) return;
    const mod = e.ctrlKey || e.metaKey;
    // plain keys never fire while typing, in a dialog or in the search palette; mod+ ones always do
    if (
      !mod &&
      (e.target as Element).closest?.(
        "input,textarea,select,[contenteditable],dialog,[role=dialog],#searchRoot",
      )
    )
      return;
    const combo = (mod ? "mod+" : "") + e.key.toLowerCase();
    for (const [y, c] of Y) if (y === combo) return run(c, e);
  });
  // reloaded because a command's extension would not load (fail above): it runs now, once
  try {
    const c = sessionStorage[RL];
    if (c && c !== "2") {
      sessionStorage[RL] = 2;
      if (K[c]) run(c);
    }
  } catch {}
}
