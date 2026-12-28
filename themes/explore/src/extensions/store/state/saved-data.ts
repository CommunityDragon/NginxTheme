// What an added extension keeps in this browser: its settings (localStorage cd.xs.<id>, as for a
// built-in one) and its own values (cd.x.<id>.<key>), all of them together within a limit.
import { LIMITS, type SettingValue } from "../sandbox/protocol";

const settingsKey = (id: string) => `cd.xs.${id}`;
const valuePrefix = (id: string) => `cd.x.${id}.`;

export function readSettings(id: string): Record<string, SettingValue> {
  try {
    return JSON.parse(window.CD.getStored(settingsKey(id)) || "{}") || {};
  } catch {
    return {};
  }
}

export function writeSetting(id: string, key: string, value: SettingValue) {
  const settings = { ...readSettings(id), [key]: value };
  window.CD.setStored(settingsKey(id), JSON.stringify(settings));
}

/** everything it stored */
export function readValues(id: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of storageKeys(valuePrefix(id))) {
    values[key.slice(valuePrefix(id).length)] = window.CD.getStored(key) ?? "";
  }
  return values;
}

/** characters of keys and values together */
export function sizeOfValues(values: Record<string, string>) {
  let size = 0;
  for (const [key, value] of Object.entries(values)) {
    size += key.length + value.length;
  }
  return size;
}

/** stores a value (null drops it); false when that would be more than it may keep */
export function writeValue(id: string, key: string, value: string | null): boolean {
  const { [key]: _before, ...others } = readValues(id);
  if (value !== null && sizeOfValues({ ...others, [key]: value }) > LIMITS.storage) {
    return false;
  }
  window.CD.setStored(valuePrefix(id) + key, value);
  return true;
}

/** the key of its own that a changed localStorage key is, undefined for any other */
export function ownKey(id: string, storageKey: string | null): string | undefined {
  const isIts = storageKey?.startsWith(valuePrefix(id));
  return isIts ? storageKey?.slice(valuePrefix(id).length) : undefined;
}

/** forgets everything it kept */
export function dropSavedData(id: string) {
  window.CD.setStored(settingsKey(id), null);
  for (const key of storageKeys(valuePrefix(id))) {
    window.CD.setStored(key, null);
  }
}

function storageKeys(prefix: string): string[] {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix));
  } catch {
    return [];
  }
}
