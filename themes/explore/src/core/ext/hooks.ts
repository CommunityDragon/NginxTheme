// The hook bus (runtime chunk only): ctx.hooks, the extensions a hook activates, and the bridges
// from core's own events to hooks.
import { extensions } from "../../extensions";
import {
  FILE_SELECT_HOOK,
  onEvent,
  PINS_CHANGE_HOOK,
  PINS_EVENT,
  ROUTE_CHANGE_HOOK,
  SELECTION_EVENT,
  THEME_CHANGE_HOOK,
} from "../../lib/events";
import type { Hook, Provider } from "./api";
import { activeExtensions, coreHost, doc, guarded, log } from "./registry";

/** hook name -> [extension id, handler] for each ctx.hooks.on */
export const hooks = new Map<string, [string, Hook][]>();
/** hook name -> [extension id, provider] for each ctx.hooks.provide */
export const providers = new Map<string, [string, Provider][]>();

/** adds the entry to the name's list in the table; returns its removal */
export const addEntry = <T>(
  table: Map<string, [string, T][]>,
  name: string,
  entry: [string, T],
) => {
  const entries = table.get(name) || [];
  entries.push(entry);
  table.set(name, entries);
  return () => {
    const i = entries.indexOf(entry);
    if (i >= 0) {
      entries.splice(i, 1);
    }
  };
};

// extensions a hook activates (a manifest's `hook` condition), not active yet: activated, then
// given the hook
const waitingFor = (name: string) =>
  Object.entries(extensions)
    .filter(
      ([id, { manifest }]) =>
        [...manifest.activate, ...(manifest.prefetch || [])].some(
          (condition) => condition.hook === name,
        ) &&
        !activeExtensions.has(id) &&
        !coreHost().CD.disabledExtensions[id],
    )
    .map(([id]) => id);

/** ctx.hooks.emit: runs the hook's handlers, then those of the extensions it activates */
export function emit(name: string, detail?: unknown) {
  log("hook", name, detail);
  for (const [id, handler] of [...(hooks.get(name) || [])]) {
    guarded(id, () => handler(detail));
  }
  for (const id of waitingFor(name)) {
    coreHost()
      .activate(id)
      .then((activated) => {
        if (activated) {
          runOwnHandlers(name, id, detail);
        }
      });
  }
}

/** the hook's handlers that one extension registered */
function runOwnHandlers(name: string, id: string, detail: unknown) {
  for (const [owner, handler] of hooks.get(name) || []) {
    if (owner === id) {
      guarded(owner, () => handler(detail));
    }
  }
}

/** ctx.hooks.ask: activates the extensions the hook activates, then collects every provider's
 *  answer */
export async function ask(name: string, ...args: unknown[]) {
  await Promise.all(waitingFor(name).map((id) => coreHost().activate(id)));
  const results = await Promise.allSettled(
    (providers.get(name) || []).map(([, provider]) => provider(...args)),
  );
  return results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
}

let wired = false;

/** turns core's own events into hooks (runtime.ts lists them); once */
export function startBridges() {
  if (wired) {
    return;
  }
  wired = true;
  onEvent(SELECTION_EVENT, (selection) => emit(FILE_SELECT_HOOK, selection));
  onEvent(PINS_EVENT, () => emit(PINS_CHANGE_HOOK));
  const html = doc.documentElement;
  let isDark = html.classList.contains("dark");
  new MutationObserver(() => {
    const nowDark = html.classList.contains("dark");
    if (nowDark === isDark) {
      return;
    }
    isDark = nowDark;
    emit(THEME_CHANGE_HOOK, nowDark);
  }).observe(html, { attributes: true, attributeFilter: ["class"] });
  for (const eventName of ["popstate", "hashchange"]) {
    addEventListener(eventName, () => emit(ROUTE_CHANGE_HOOK, location.href));
  }
}
