// An extension as the registry lists it (registry.json, built by the extensions repo from each
// manifest). It says everything the page has to know before it runs any of the extension's code.
import {
  type PageFile,
  PERMISSIONS,
  type Permission,
  PLACES,
  type PlaceName,
  type SettingValue,
} from "../sandbox/protocol.ts";

/** a text by language tag; "en" is always there */
export type Texts = Record<string, string>;

export const CATEGORIES = ["pictures", "files", "links", "notes", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

/** a command of an extension: the keys that run it, and what it does in words */
export interface EntryCommand {
  label: Texts;
  keys?: string[];
}

/** a setting the visitor finds on the extension's page */
export interface EntrySetting {
  label: Texts;
  default: SettingValue;
}

/** a button for the files whose name ends like this, in the details panel */
export interface EntryFileAction {
  endings: string[];
  label: Texts;
  icon: string;
  /** a link on our own hosts; {name} is the file's name */
  href: string;
}

export interface Screenshot {
  /** relative to the host */
  src: string;
  width: number;
  height: number;
}

export interface Entry {
  /** "<publisher>.<name>" */
  id: string;
  version: string;
  api: number;
  name: Texts;
  description: Texts;
  about?: Texts;
  category: Category;
  /** relative to the host */
  icon: string;
  places: PlaceName[];
  permissions: Permission[];
  /** other sites its code may load data from */
  hosts: string[];
  commands: Record<string, EntryCommand>;
  settings: Record<string, EntrySetting>;
  fileActions: EntryFileAction[];
  screenshots: Screenshot[];
  /** bytes of its code, compressed */
  size: number;
  sha256: string;
  /** "2026-12-28" */
  updated: string;
}

/** the id of a store extension holds exactly one dot; a built-in one's never does */
const EXTENSION_ID = /^[a-z\d]+(?:-[a-z\d]+)*\.[a-z\d]+(?:-[a-z\d]+)*$/;
const VERSION = /^\d+\.\d+\.\d+(?:-[a-z\d.]+)?$/;
const HOST = /^https:\/\/[a-z\d.-]+$/;

/** the value as an Entry, null when it is not one: a registry this page does not understand must
 *  not break it, and a developer's own comes from anywhere */
export function readEntry(value: unknown): Entry | null {
  const raw = (value ?? {}) as Record<string, unknown>;
  const isValid =
    matches(raw.id, EXTENSION_ID) &&
    matches(raw.version, VERSION) &&
    typeof raw.api === "number" &&
    isTexts(raw.name) &&
    isTexts(raw.description) &&
    typeof raw.icon === "string" &&
    listOf(raw.hosts).every((host) => matches(host, HOST)) &&
    listOf(raw.permissions).every((name) => PERMISSIONS.includes(name as Permission)) &&
    listOf(raw.places).every((place) => PLACES.includes(place as PlaceName));
  if (!isValid) {
    return null;
  }
  return {
    ...(raw as unknown as Entry),
    category: CATEGORIES.includes(raw.category as Category) ? (raw.category as Category) : "other",
    places: listOf(raw.places) as PlaceName[],
    permissions: listOf(raw.permissions) as Permission[],
    hosts: listOf(raw.hosts) as string[],
    commands: (raw.commands ?? {}) as Entry["commands"],
    settings: (raw.settings ?? {}) as Entry["settings"],
    fileActions: listOf(raw.fileActions) as EntryFileAction[],
    screenshots: listOf(raw.screenshots) as Screenshot[],
  };
}

/** the text in the page's language, else English */
export const textIn = (texts: Texts | undefined, lang = window.CD.lang): string =>
  texts?.[lang] || texts?.en || "";

/** the button of a file action, for this file */
export const fileActionHref = (action: EntryFileAction, file: Pick<PageFile, "name">) =>
  action.href.replaceAll("{name}", encodeURIComponent(file.name));

function matches(value: unknown, pattern: RegExp) {
  return typeof value === "string" && pattern.test(value);
}

function isTexts(value: unknown) {
  return typeof (value as Texts | undefined)?.en === "string";
}

function listOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}
