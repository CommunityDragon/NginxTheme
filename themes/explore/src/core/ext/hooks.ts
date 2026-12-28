// The hook bus and the services (runtime chunk only): ext.emit and ext.on, the extensions a hook
// starts (`start: { on }`), and ext.provide and ext.use.
import entries from "virtual:cd-extensions";
import type { Hook } from "../../api/types";
import type { Service } from "../../lib/events";
import type { Entry } from "./compile";
import { activeExtensions, coreHost, extraEntries, guarded, log } from "./registry";

/** hook name -> [extension id, handler] for each ext.on */
export const hooks = new Map<string, [string, Hook][]>();
/** service name -> [extension id, value] for each ext.provide, in the order they came */
const services = new Map<string, [string, unknown][]>();

/** adds the entry to the name's list in the table; returns its removal */
export const addEntry = <T>(
  table: Map<string, [string, T][]>,
  name: string,
  entry: [string, T],
) => {
  const list = table.get(name) || [];
  list.push(entry);
  table.set(name, list);
  return () => {
    const i = list.indexOf(entry);
    if (i >= 0) {
      list.splice(i, 1);
    }
  };
};

/** the extensions, built-in or added at run time, that are not off and match */
const extensionsWhere = (test: (entry: Entry) => boolean) =>
  Object.entries({ ...entries, ...extraEntries })
    .filter(([id, entry]) => test(entry) && !coreHost().CD.disabledExtensions[id])
    .map(([id]) => id);

/** the extensions a hook starts (`start: { on }`, or a prefetch on it) */
const hookedBy = (name: string) =>
  extensionsWhere((entry) =>
    [...entry.activate, ...(entry.prefetch || [])].some((condition) => condition.hook === name),
  );

/** ext.emit: runs the hook's handlers, then starts the extensions waiting for it and gives it to
 *  them */
export function emit(name: string, detail?: unknown) {
  log("hook", name, detail);
  checkPlain(`the detail of hook ${name}`, detail);
  for (const [id, handler] of [...(hooks.get(name) || [])]) {
    guarded(id, () => handler(detail));
  }
  for (const id of hookedBy(name).filter((id) => !activeExtensions.has(id))) {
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

/** ext.provide: the value is the service's until the extension turns off (the removal) */
export const provide = (id: string, service: Service<unknown>, value: unknown) =>
  addEntry(services, service, [id, value]);

/** ext.use: starts the service's providers (those still starting too: a start is shared), then
 *  gives every value provided */
export async function use<T>(service: Service<T>): Promise<T[]> {
  const providers = extensionsWhere((entry) => entry.provides?.includes(service) === true);
  await Promise.all(providers.map((id) => coreHost().activate(id)));
  return (services.get(service) || []).map(([, value]) => value as T);
}

/** in development: throws unless the value is plain data, which a hook must carry so it can cross
 *  into the sandbox of an extension a visitor added (src/extensions/store) */
function checkPlain(what: string, value: unknown) {
  if (import.meta.env.MODE !== "development" || value === undefined) {
    return;
  }
  try {
    structuredClone(value);
  } catch {
    throw new Error(`[cd] ${what} is not plain data (structuredClone can't copy it)`);
  }
}
