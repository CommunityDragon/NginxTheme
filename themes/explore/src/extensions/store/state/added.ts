// What the visitor added: one record in this browser (localStorage cd.added), with a copy of each
// entry, so an extension starts without waiting for the registry. Without any, the record is not
// there and nothing of all this is ever loaded (manifest.ts).
import { signal } from "@preact/signals";
import type { StopReason } from "../sandbox/check-message";
import type { Entry } from "./entry";
import { loadRegistry } from "./registry";
import { type Added, type AddedById, applyRegistry } from "./updates";

const KEY = "cd.added";

interface Saved {
  extensions?: AddedById;
  /** developer mode: where the extension being written is served from (http://localhost:<port>) */
  dev?: string;
}

/** the added extensions, by id */
export const added = signal<AddedById>(read().extensions ?? {});
/** developer mode's address, "" when it is off */
export const devAddress = signal(read().dev ?? "");

function read(): Saved {
  try {
    return JSON.parse(window.CD.getStored(KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function save() {
  const saved: Saved = {};
  if (Object.keys(added.value).length > 0) {
    saved.extensions = added.value;
  }
  if (devAddress.value) {
    saved.dev = devAddress.value;
  }
  window.CD.setStored(KEY, Object.keys(saved).length > 0 ? JSON.stringify(saved) : null);
}

/** another tab added, removed or switched one */
export function followOtherTabs(signalOff: AbortSignal) {
  addEventListener(
    "storage",
    (event) => {
      if (event.key === KEY) {
        added.value = read().extensions ?? {};
        devAddress.value = read().dev ?? "";
      }
    },
    { signal: signalOff },
  );
}

/** adds an extension, or replaces the version that is there */
export function addExtension(entry: Entry) {
  change(entry.id, { entry, isOn: true });
}

export function removeExtension(id: string) {
  const { [id]: _removed, ...rest } = added.value;
  added.value = rest;
  save();
}

/** the visitor's switch */
export function switchExtension(id: string, isOn: boolean) {
  const before = added.value[id];
  if (before) {
    change(id, { entry: before.entry, isOn });
  }
}

/** it broke a rule: off, until the visitor turns it on again or a new version comes */
export function switchOffFor(id: string, stopped: StopReason) {
  const before = added.value[id];
  if (before) {
    change(id, { ...before, isOn: false, stopped });
  }
}

function change(id: string, next: Added) {
  added.value = { ...added.value, [id]: next };
  save();
}

export function setDevAddress(address: string) {
  devAddress.value = address;
  save();
}

/** asks the registry what is new; without an answer everything stays as it is */
export async function bringUpToDate() {
  const registry = await loadRegistry().catch(() => null);
  const next = registry ? applyRegistry(added.value, registry) : added.value;
  if (next !== added.value) {
    added.value = next;
    save();
  }
}
