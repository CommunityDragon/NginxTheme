// The dictionaries: src/i18n/locales/<tag>.json (plus each game's strings) cut into the blocking file
// every language's visitors load, its lazy half and the notice / 404 strings.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { transformWithEsbuild } from "vite";
import { GAMES } from "../../../../shared/tooling/games.ts";
import { expand, type G, withGames } from "../extensions/games";
import { extDir } from "../extensions/manifests";
import { BASE, type Dict, hash6, type Json, noExport, readSrc, SRC } from "./common";

const LOCALES = join(SRC, "i18n/locales");
export const LANG_CSS = join(SRC, "i18n/lang.css");

/** namespaces the game-data view extensions load themselves (core/view-words.ts words(), through a
 *  `<locale>.json?words` import that load() below trims to them), so they stay out of the blocking
 *  dictionaries and the shared English chunk */
export const WORDS = ["champion", "runes", "emblem", "tftplan"];
const LAZY = new RegExp(`^(${WORDS.join("|")})\\.`);
/** in the shell, but only seen once a menu is open: these ship in the lazy file, and boot/i18n.ts
 *  hides them (class xl) until core/ext/host.ts has merged it, so English never flashes */
const SHELL_LAZY = /^navbar\.(projectsMenu|linksMenu)\.\w+\.description$/;
/** namespaces only lazily loaded code reads (besides src/extensions/<id>/): the search palette
 *  (src/extensions/search), the translated tab titles (src/core/seo.ts) and the extensions' own
 *  names and descriptions (ext.<id>.name, .description: the settings list, core/ext/runtime.ts) */
const LAZY_NS = ["palette", "seo", "ext"];
/** an extension's strings core shows itself, before (or instead of) loading it: the stand-in
 *  field's name and the load-failure toast (core/ext/host.ts). They block like the shell's. */
const CORE_EXT = /^[\w-]+\.(label|loadFail)$/;
/** shell strings only some pages show: the donation notice (listing pages until it is hidden) and
 *  the status pages. They block like the rest, but from a second file (<lang>.n.<hash>.js) that
 *  boot.ts writes only on pages that show them, so the dictionary every page blocks on stays small */
const COND = /^(notice|nf|err)\./;
export const EN_ID = "virtual:cd-en";
/** CLDR plural categories. A plural is an object of them with at least "other":
 *  "nFiles": { "one": "{n} file", "other": "{n} files" } -> nFiles.one, nFiles.other */
const CATS = new Set(["zero", "one", "two", "few", "many", "other"]);

const isPlural = (v: unknown): v is Dict =>
  !!v &&
  typeof v === "object" &&
  "other" in v &&
  Object.entries(v).every(([c, s]) => CATS.has(c) && typeof s === "string");
const flat = (o: Json, p = "", out: Dict = {}): Dict => {
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === "object") flat(v as Json, `${p}${k}.`, out);
    else if (!LAZY.test(p + k)) out[p + k] = String(v);
  }
  return out;
};
/** base keys of the plural objects ("list.nFiles") */
const plurals = (o: Json, p = "", out = new Set<string>()) => {
  for (const [k, v] of Object.entries(o))
    if (isPlural(v)) out.add(p + k);
    else if (v && typeof v === "object") plurals(v as Json, `${p}${k}.`, out);
  return out;
};
export const readJson = (lang: string): Json =>
  JSON.parse(readFileSync(join(LOCALES, `${lang}.json`), "utf8"));
/** src/i18n/lang.css, minified, cut to the rules for one language: those whose :lang() matches
 *  it (:lang(zh) matches zh-TW) and those without :lang(). Plain rules only, no at-rules. */
const langCss = (tag: string) => {
  const t = tag.toLowerCase();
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
    .filter((r) => {
      const ls = [...r.slice(0, r.indexOf("{")).matchAll(/:lang\(([\w-]+)\)/g)];
      return (
        !ls.length ||
        ls.some(([, l]) => t === l.toLowerCase() || t.startsWith(`${l.toLowerCase()}-`))
      );
    })
    .join("");
};

/** a language's main dictionary with the games' strings merged in */
export const dict = (lang: string, gs: G[]) => withGames(readJson(lang), lang, gs);
export const locale = (lang: string, gs: G[]): Dict => flat(dict(lang, gs));

type Emit = {
  emitFile(f: { type: "asset"; fileName: string; source: string }): unknown;
  warn(m: string): void;
};

/** emits v5/i18n/<lang>.<hash>.js (blocking), .n. (notice, 404) and .x. (lazy) for every language but
 *  English; returns lang -> hash for boot's __I18N__. pageFiles: the pages and parts (relative to
 *  src/) whose data-i / data-ia / "key" references keep a string in the blocking file. */
export async function emitDictionaries(ctx: Emit, gs: G[], pageFiles: string[]) {
  // one blocking dictionary script per non-English locale (every src/i18n/locales/*.json:
  // dropping a file in adds the language, boot.ts matches it through __I18N__)
  const enJson = dict("en", gs);
  const en = flat(enJson);
  const pl = plurals(enJson);
  const tr = await transformWithEsbuild(readSrc("boot/i18n.ts"), "i18n.ts", {
    minify: true,
    target: "es2019",
  });
  const i18n: Record<string, string> = {};
  const codes: Record<string, string> = {};
  const ncodes: Record<string, string> = {};
  // A namespace named after an extension (src/extensions/<id>/, shared/games/<id>/) holds strings
  // only that lazy extension renders: they go into a second, lazy file (CD.lazyDictionaryUrl) that
  // core/ext/host.ts merges into CD.dictionary before activating one, so the blocking dictionary stays small
  // as extensions add strings.
  // Keys the shell or boot script reference (data-i, data-ia, "key") stay blocking, except
  // SHELL_LAZY, and so do CORE_EXT.
  const isl = new Set([...readdirSync(extDir(SRC)), ...readdirSync(GAMES), ...LAZY_NS]);
  const shell = pageFiles.map((f) => expand(readSrc(f), gs)).join("\n");
  const lazy = (k: string) =>
    SHELL_LAZY.test(k) ||
    (isl.has(k.split(".")[0]) &&
      !CORE_EXT.test(k) &&
      !new RegExp(`[=:"']${k.replace(/\./g, "\\.")}(?![\\w.])`).test(shell));
  // plural keys go by their base ("list.nFiles"), and every category the language uses ships,
  // even one that reads like English (else tn() would fall to the language's .other)
  const base = (k: string) => {
    const i = k.lastIndexOf(".");
    return i > 0 && pl.has(k.slice(0, i)) ? k.slice(0, i) : "";
  };
  const plain = Object.keys(en).filter((k) => !base(k));
  for (const f of readdirSync(LOCALES).sort()) {
    if (!f.endsWith(".json")) continue;
    const lang = basename(f, ".json");
    if (lang === "en") continue;
    const d = locale(lang, gs);
    const cats = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
    const keys = [...plain, ...[...pl].flatMap((b) => cats.map((c) => `${b}.${c}`))];
    // keys English lacks (renamed, misspelt, or a plural form the language has no use for)
    // never ship; npm run i18n:check lists them, the build only counts them
    const want = new Set(keys);
    const extra = Object.keys(d).filter((k) => !want.has(k));
    if (extra.length)
      ctx.warn(
        `${f}: ${extra.length} key(s) not in en.json, dropped: ${extra.slice(0, 5).join(", ")}${extra.length > 5 ? ", …" : ""}`,
      );
    const L: Dict = {};
    const X: Dict = {};
    const N: Dict = {};
    for (const k of keys) {
      const b = base(k);
      if (d[k] && (b || d[k] !== en[k])) (lazy(b || k) ? X : COND.test(k) ? N : L)[k] = d[k];
    }
    // the language's typography rides along under a key no string uses (boot/i18n.ts)
    const sty = langCss(lang);
    if (sty) L["~css"] = sty;
    const xcode = `export default ${JSON.stringify(X)};\n`;
    const xName = `v5/i18n/${lang}.x.${hash6(xcode)}.js`;
    ctx.emitFile({ type: "asset", fileName: xName, source: xcode });
    codes[lang] =
      `(function(L){${noExport(tr.code)}})(${JSON.stringify(L)});CD.lazyDictionaryUrl=${JSON.stringify(BASE + xName)};\n`;
    // runs right after the main file (same document.write), before <body> is parsed
    ncodes[lang] = `CD.dictionary&&Object.assign(CD.dictionary,${JSON.stringify(N)});\n`;
  }
  // One hash over all of them: __I18N__ (inline on every page) then repeats a single value,
  // which compresses to almost nothing however many languages there are. A visitor only ever
  // fetches their own language, so a change elsewhere costs them one re-download of ~2 KB.
  const h = hash6(Object.values(codes).join("") + Object.values(ncodes).join(""));
  for (const [lang, source] of Object.entries(codes)) {
    ctx.emitFile({
      type: "asset",
      fileName: `v5/i18n/${lang}.${h}.js`,
      source,
    });
    ctx.emitFile({
      type: "asset",
      fileName: `v5/i18n/${lang}.n.${h}.js`,
      source: ncodes[lang],
    });
    // boot builds the URLs: /.theme/v5/i18n/<lang>.<hash>.js and <lang>.n.<hash>.js
    i18n[lang] = h;
  }
  return i18n;
}
