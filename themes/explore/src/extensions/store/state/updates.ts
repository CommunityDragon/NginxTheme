// What happens to the added extensions when the registry says something new: a blocked one is turned
// off, a new version that asks for nothing more replaces the old one, and one that asks for more
// waits until the visitor says yes. Pure.
import type { StopReason } from "../sandbox/check-message.ts";
import type { Entry } from "./entry.ts";

/** an extension the visitor added. Adding it was saying yes to its version's permissions and hosts,
 *  so its entry is also the record of what was agreed to */
export interface Added {
  entry: Entry;
  isOn: boolean;
  /** why it was turned off, when it was not the visitor */
  stopped?: StopReason;
}

export type AddedById = Record<string, Added>;

/** an extension that was pulled: every version, or only these */
export interface Blocked {
  id: string;
  versions?: string[];
}

export interface Registry {
  extensions: Entry[];
  blocked: Blocked[];
}

export const isBlocked = (blocked: Blocked[], { id, version }: Pick<Entry, "id" | "version">) =>
  blocked.some((each) => each.id === id && (!each.versions || each.versions.includes(version)));

/** the permissions and hosts the new version wants and the old one did not */
export function asksForMore(before: Entry, after: Entry) {
  return {
    permissions: after.permissions.filter((each) => !before.permissions.includes(each)),
    hosts: after.hosts.filter((each) => !before.hosts.includes(each)),
  };
}

/** a newer version that waits for the visitor's yes, if there is one */
export function waitingUpdate(added: Added | undefined, registry: Registry): Entry | undefined {
  const newest = registry.extensions.find((entry) => entry.id === added?.entry.id);
  const isNew = added && newest && newest.version !== added.entry.version;
  return isNew && !isBlocked(registry.blocked, newest) ? newest : undefined;
}

/** the added extensions as they must be now; the same object when nothing changes */
export function applyRegistry(added: AddedById, registry: Registry): AddedById {
  const next: AddedById = {};
  let hasChanged = false;
  for (const [id, before] of Object.entries(added)) {
    next[id] = afterUpdate(before, registry);
    hasChanged ||= next[id] !== before;
  }
  return hasChanged ? next : added;
}

function afterUpdate(before: Added, registry: Registry): Added {
  const newest = waitingUpdate(before, registry);
  const more = newest && asksForMore(before.entry, newest);
  if (newest && more?.permissions.length === 0 && more.hosts.length === 0) {
    // a version that fixes what the last one was stopped for starts again
    const isOn = before.isOn || before.stopped !== undefined;
    return { entry: newest, isOn };
  }
  if (before.stopped !== "blocked" && isBlocked(registry.blocked, before.entry)) {
    return { ...before, isOn: false, stopped: "blocked" };
  }
  return before;
}
