// An extension's own strings, for whoever starts it.
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Plugin } from "vite";

/** Plain JS: esbuild has run already, Vite's import.meta.glob plugin runs after this */
export const STRINGS_CODE = `
export { default as __en } from "./i18n/en.json";
export const __strings = import.meta.glob(["./i18n/*.json", "!./i18n/en.json"], { import: "default" });`;

/** whether the extension of this file (its index.tsx or embed.tsx) has any */
export const hasStrings = (file: string) => existsSync(join(dirname(file), "i18n/en.json"));

/** an extension's embed.ts(x) */
const EMBED = /\/src\/extensions\/[a-z0-9-]+\/embed\.tsx$/;

/** adds them to the code that shows it in a frame (src/embed), as the site's build does for its index.ts(x) */
export const extensionStrings = (): Plugin => ({
  name: "cd-extension-strings",
  transform(code, id) {
    const file = id.split("?")[0];
    return EMBED.test(file) && hasStrings(file) ? { code: code + STRINGS_CODE, map: null } : null;
  },
});
