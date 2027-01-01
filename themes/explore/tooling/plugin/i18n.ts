// The dictionaries: src/i18n/locales/<tag>.json (plus each game's strings) cut into the blocking
// file every language's visitors load, its lazy half and the notice / 404 strings.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { transformWithEsbuild } from "vite";
import { GAMES } from "../../../../shared/tooling/games.ts";
import { type BuildGame, expand, withGames } from "../extensions/games";
import { withLibrary } from "../extensions/library";
import { extensionsDir, type Manifests } from "../extensions/manifests";
import { BASE, type Dict, hash6, type Json, noExport, readSrc, SOURCE_DIR } from "./common";

const LOCALES = join(SOURCE_DIR, "i18n/locales");
/** per-language typography: each dictionary script carries its language's rules */
export const LANG_CSS = join(SOURCE_DIR, "i18n/lang.css");

/** namespaces the game-data view extensions load themselves (core/ext/words.ts, through a
 *  `<locale>.json?words` import that loadVirtual() (virtual.ts) trims to them), so they stay out of
 *  the blocking dictionaries and the shared English chunk */
export const WORDS = ["champion", "runes", "emblem", "tftplan"];
const WORDS_KEY = new RegExp(`^(${WORDS.join("|")})\\.`);
/** in the shell, but only seen once a menu is open: these ship in the lazy file, and boot/i18n.ts
 *  hides them (class is-dictionary-loading) until core/ext/host.ts has merged it, so English never
 *  flashes */
const SHELL_LAZY = /^navbar\.(projectsMenu|linksMenu)\.\w+\.description$/;
/** namespaces only lazily loaded code reads (besides src/extensions/<id>/): the search palette
 *  (src/extensions/search), the sheets (src/components/Tearsheet.tsx), the translated tab titles
 *  (src/core/seo.ts) and the extensions' own
 *  names and descriptions (ext.<id>.name, .description: the settings list, core/ext/registry.ts) */
const LAZY_CODE_NAMESPACES = ["palette", "seo", "ext", "sheet"];
/** an extension's strings core shows itself, before (or instead of) loading it: the stand-in
 *  field's name and the load-failure toast (core/ext/host.ts). They block like the shell's. */
const CORE_EXTENSION_KEY = /^[\w-]+\.(label|loadFail)$/;
/** shell strings only some pages show: the donation notice (listing pages until it is hidden)
 *  and the status pages. They block like the rest, but from a second file (<lang>.n.<hash>.js)
 *  that boot.ts writes only on pages that show them, so the dictionary every page blocks on
 *  stays small */
const CONDITIONAL_KEY = /^(notice|nf|err)\./;
/** CLDR plural categories. A plural is an object of them with at least "other":
 *  "nFiles": { "one": "{n} file", "other": "{n} files" } -> nFiles.one, nFiles.other */
const PLURAL_CATEGORIES = new Set(["zero", "one", "two", "few", "many", "other"]);

const isPlural = (value: unknown): value is Dict =>
  !!value &&
  typeof value === "object" &&
  "other" in value &&
  Object.entries(value).every(
    ([category, text]) => PLURAL_CATEGORIES.has(category) && typeof text === "string",
  );
const flatten = (object: Json, prefix = "", out: Dict = {}): Dict => {
  for (const [key, value] of Object.entries(object)) {
    if (value && typeof value === "object") {
      flatten(value as Json, `${prefix}${key}.`, out);
    } else if (!WORDS_KEY.test(prefix + key)) {
      out[prefix + key] = String(value);
    }
  }
  return out;
};
/** base keys of the plural objects ("list.nFiles") */
const plurals = (object: Json, prefix = "", out = new Set<string>()) => {
  for (const [key, value] of Object.entries(object)) {
    if (isPlural(value)) {
      out.add(prefix + key);
    } else if (value && typeof value === "object") {
      plurals(value as Json, `${prefix}${key}.`, out);
    }
  }
  return out;
};
/** a language's src/i18n/locales/<lang>.json, parsed */
export const readJson = (lang: string): Json =>
  JSON.parse(readFileSync(join(LOCALES, `${lang}.json`), "utf8"));
/** src/i18n/lang.css, minified, cut to the rules for one language: those whose :lang() matches
 *  it (:lang(zh) matches zh-TW) and those without :lang(). Plain rules only, no at-rules. */
const langCss = (tag: string) => {
  const lowerTag = tag.toLowerCase();
  const rules =
    readFileSync(LANG_CSS, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\s+/g, " ")
      .replace(/\s*([{};,>]|!important)\s*/g, "$1")
      .replace(/\(\s+/g, "(")
      .replace(/\s+\)/g, ")")
      .replace(/([{;][\w-]+):\s*/g, "$1:")
      .replace(/;}/g, "}")
      .trim()
      .match(/[^{}]+\{[^{}]*\}/g) || [];
  return rules
    .filter((rule) => {
      const langs = [...rule.slice(0, rule.indexOf("{")).matchAll(/:lang\(([\w-]+)\)/g)];
      return (
        !langs.length ||
        langs.some(
          ([, lang]) =>
            lowerTag === lang.toLowerCase() || lowerTag.startsWith(`${lang.toLowerCase()}-`),
        )
      );
    })
    .join("");
};

/** what a dictionary takes strings from besides its own file */
interface Sources {
  games: BuildGame[];
  manifests: Manifests;
}

/** a language's main dictionary with the games' strings and the names of the views' lists merged in */
export const mainDictionary = (lang: string, { games, manifests }: Sources) =>
  withLibrary(withGames(readJson(lang), lang, games), lang, manifests, SOURCE_DIR);
/** a language's main dictionary flattened to dotted keys, without the WORDS namespaces */
export const locale = (lang: string, sources: Sources): Dict =>
  flatten(mainDictionary(lang, sources));

type Emit = {
  emitFile(asset: { type: "asset"; fileName: string; source: string }): unknown;
  warn(message: string): void;
};

/** emits v5/i18n/<lang>.<hash>.js (blocking), .n. (notice, 404) and .x. (lazy) for every language
 *  but English; returns lang -> hash for boot's __I18N__. pageFiles: the pages and parts (relative
 *  to src/) whose data-i / data-ia / "key" references keep a string in the blocking file;
 *  bootKeys: the strings of extensions that the boot script draws, which block too. */
export async function emitDictionaries(
  ctx: Emit,
  sources: Sources,
  { pageFiles, bootKeys }: { pageFiles: string[]; bootKeys: Set<string> },
) {
  // one blocking dictionary script per non-English locale (every src/i18n/locales/*.json:
  // dropping a file in adds the language, boot.ts matches it through __I18N__)
  const { games } = sources;
  const englishJson = mainDictionary("en", sources);
  const english = flatten(englishJson);
  const pluralBases = plurals(englishJson);
  const dictionaryScript = await transformWithEsbuild(readSrc("boot/i18n.ts"), "i18n.ts", {
    minify: true,
    target: "es2019",
  });
  const i18n: Record<string, string> = {};
  const scripts: Record<string, string> = {};
  const noticeScripts: Record<string, string> = {};
  // A namespace named after an extension (src/extensions/<id>/, shared/games/<id>/) holds strings
  // only that lazy extension renders: they go into a second, lazy file (CD.lazyDictionaryUrl) that
  // core/ext/host.ts merges into CD.dictionary before activating one, so the blocking dictionary
  // stays small as extensions add strings. Keys the shell or boot script reference (data-i,
  // data-ia, "key") stay blocking, except SHELL_LAZY, and so do the CORE_EXTENSION_KEY ones.
  const lazyNamespaces = new Set([
    ...readdirSync(extensionsDir(SOURCE_DIR)),
    ...readdirSync(GAMES),
    ...LAZY_CODE_NAMESPACES,
  ]);
  const shell = pageFiles.map((file) => expand(readSrc(file), games)).join("\n");
  const isLazy = (key: string) =>
    SHELL_LAZY.test(key) ||
    (lazyNamespaces.has(key.split(".")[0]) &&
      !CORE_EXTENSION_KEY.test(key) &&
      !bootKeys.has(key) &&
      !new RegExp(`[=:"']${key.replace(/\./g, "\\.")}(?![\\w.])`).test(shell));
  // plural keys go by their base ("list.nFiles"), and every category the language uses ships,
  // even one that reads like English (else tn() would fall to the language's .other)
  const pluralBase = (key: string) => {
    const i = key.lastIndexOf(".");
    return i > 0 && pluralBases.has(key.slice(0, i)) ? key.slice(0, i) : "";
  };
  const plainKeys = Object.keys(english).filter((key) => !pluralBase(key));
  for (const file of readdirSync(LOCALES).sort()) {
    if (!file.endsWith(".json")) {
      continue;
    }
    const lang = basename(file, ".json");
    if (lang === "en") {
      continue;
    }
    const strings = locale(lang, sources);
    const categories = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
    const keys = [
      ...plainKeys,
      ...[...pluralBases].flatMap((base) => categories.map((category) => `${base}.${category}`)),
    ];
    // keys English lacks (renamed, misspelt, or a plural form the language has no use for)
    // never ship; npm run i18n:check lists them, the build only counts them
    const wanted = new Set(keys);
    const extra = Object.keys(strings).filter((key) => !wanted.has(key));
    if (extra.length) {
      ctx.warn(
        `${file}: ${extra.length} key(s) not in en.json, dropped: ${extra.slice(0, 5).join(", ")}${extra.length > 5 ? ", …" : ""}`,
      );
    }
    const blocking: Dict = {};
    const lazyStrings: Dict = {};
    const conditional: Dict = {};
    /** the file a string ships in: the lazy one, the conditional one, or the one every page
     *  blocks on */
    const dictionaryFor = (key: string, base: string) => {
      if (isLazy(base || key)) {
        return lazyStrings;
      }
      return CONDITIONAL_KEY.test(key) ? conditional : blocking;
    };
    for (const key of keys) {
      const base = pluralBase(key);
      if (strings[key] && (base || strings[key] !== english[key])) {
        dictionaryFor(key, base)[key] = strings[key];
      }
    }
    // the language's typography rides along under a key no string uses (boot/i18n.ts)
    const typography = langCss(lang);
    if (typography) {
      blocking["~css"] = typography;
    }
    const lazyScript = `export default ${JSON.stringify(lazyStrings)};\n`;
    const lazyFile = `v5/i18n/${lang}.x.${hash6(lazyScript)}.js`;
    ctx.emitFile({ type: "asset", fileName: lazyFile, source: lazyScript });
    scripts[lang] =
      `(function(L){${noExport(dictionaryScript.code)}})(${JSON.stringify(blocking)});CD.lazyDictionaryUrl=${JSON.stringify(BASE + lazyFile)};\n`;
    // runs right after the main file (same document.write), before <body> is parsed
    noticeScripts[lang] =
      `CD.dictionary&&Object.assign(CD.dictionary,${JSON.stringify(conditional)});\n`;
  }
  // One hash over all of them: __I18N__ (inline on every page) then repeats a single value,
  // which compresses to almost nothing however many languages there are. A visitor only ever
  // fetches their own language, so a change elsewhere costs them one re-download of ~2 KB.
  const hash = hash6(Object.values(scripts).join("") + Object.values(noticeScripts).join(""));
  for (const [lang, source] of Object.entries(scripts)) {
    ctx.emitFile({
      type: "asset",
      fileName: `v5/i18n/${lang}.${hash}.js`,
      source,
    });
    ctx.emitFile({
      type: "asset",
      fileName: `v5/i18n/${lang}.n.${hash}.js`,
      source: noticeScripts[lang],
    });
    // boot builds the URLs: /.theme/v5/i18n/<lang>.<hash>.js and <lang>.n.<hash>.js
    i18n[lang] = hash;
  }
  return i18n;
}
