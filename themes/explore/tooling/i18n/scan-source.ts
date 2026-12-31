// i18n-check.ts's source half: inline English that differs from en.json (drift), keys en.json lacks
// (unknown) and keys nothing references (unused).
import { readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { type BuildGame, expand } from "../extensions/games.ts";
import type { FlatDictionary } from "./compare-locales.ts";
import { scanShell } from "./scan-shell.ts";
import { callArguments, literalText, unescapeText, walk } from "./source-text.ts";

/** the main dictionary's keys over `files`. `extensionIds`: the extensions; `notKeys`: their
 *  command ids and the place names, which look like keys but are not */
export function scanSource(
  root: string,
  files: string[],
  games: BuildGame[],
  mainEnglish: FlatDictionary,
  extensionIds: string[],
  notKeys: Set<string>,
) {
  const english = mainEnglish.strings;
  const drift: string[] = [];
  const unknown = new Set<string>();
  const used = new Set<string>();
  const prefixes = new Set<string>();
  // `${id}.loadFail` (core/ext/host.ts): <extension id>.loadFail is used for every extension
  const suffixes = new Set<string>();
  // quoted strings (also inside templates) and template literals, each on their own
  const quotedStrings = [/"((?:\\.|[^"\\\n])*)"/g, /'((?:\\.|[^'\\\n])*)'/g];
  const templateLiteral = /`((?:\\.|[^`\\])*)`/g;
  const checkText = (where: string, key: string, got: string) => {
    if (!(key in english)) {
      unknown.add(`${key} (${where})`);
    } else if (got !== english[key]) {
      drift.push(
        `${where}: ${key} = ${JSON.stringify(got)}, en.json ${JSON.stringify(english[key])}`,
      );
    }
  };
  for (const filePath of files) {
    // the shell as the build writes it: its game lists expanded
    const source = filePath.endsWith(".html")
      ? expand(readFileSync(filePath, "utf8"), games)
      : readFileSync(filePath, "utf8");
    const relativePath = relative(root, filePath);
    // every string literal that looks like a key, and template prefixes such as `games.${g}`
    for (const pattern of quotedStrings) {
      for (const match of source.matchAll(pattern)) {
        if (
          /^[\w-]+(\.[\w-]+)+$/.test(match[1]) &&
          // a selector ("footer.site-footer"), not a key
          !/(querySelector(All)?|closest|matches)\(\s*$/.test(
            source.slice(Math.max(0, match.index - 24), match.index),
          )
        ) {
          used.add(match[1]);
        }
      }
    }
    // t(`list.units.${u}`, …) inside another template, which the backtick pairing below misses
    for (const match of source.matchAll(/\bt\(\s*`([\w.]+\.)\$\{/g)) {
      prefixes.add(match[1]);
    }
    for (const match of source.matchAll(templateLiteral)) {
      if (/^[\w-]+(\.[\w-]+)+$/.test(match[1])) {
        used.add(match[1]);
      }
      const suffix = /^\$\{\w+\}((?:\.[\w-]+)+)$/.exec(match[1]);
      if (suffix) {
        suffixes.add(suffix[1]);
      }
      // `p.${["a", "b"][i]}` names its keys: p.a and p.b, not the whole p namespace
      const keyList = /^([\w.]+\.)\$\{\[([^\]]*)\]\[\w+\]\}$/.exec(match[1]);
      if (keyList) {
        for (const word of keyList[2].matchAll(/["'](\w+)["']/g)) {
          used.add(keyList[1] + word[1]);
        }
        continue;
      }
      for (const prefix of match[1].matchAll(/(?:^|[^\w.])(\w+(?:\.\w+)*\.?\w*)\$\{/g)) {
        if (prefix[1].includes(".")) {
          prefixes.add(prefix[1]);
        }
      }
    }
    // English kept in a map next to its code ({"palette.nResults.one": "{n} result"}); a key-like
    // value is a ternary's other branch (c ? "a.b" : "c.d"), not English
    for (const match of source.matchAll(
      /["']([a-zA-Z]\w*(?:\.[\w-]+)+)["']\s*:\s*(["'])((?:\\.|(?!\2).)*)\2/g,
    )) {
      if (match[1] in english && !/^[\w-]+(\.[\w-]+)+$/.test(match[3])) {
        checkText(`${relativePath} map`, match[1], unescapeText(match[3]));
      }
    }
    for (const match of source.matchAll(/data-i=("?)([\w.-]+)\1/g)) {
      used.add(match[2]);
    }
    for (const match of source.matchAll(/data-ia="([^"]+)"/g)) {
      for (const pair of match[1].split(";")) {
        used.add(pair.split(":")[1]);
      }
    }
    // CD.t("key", "English") and the navmenu's t("key", "English")
    for (const match of source.matchAll(/\bt\(\s*(["'])([\w.]+)\1\s*,/g)) {
      const args = callArguments(source, match.index + match[0].indexOf("(") + 1);
      const inlineEnglish = literalText(args[1]);
      if (inlineEnglish != null) {
        checkText(`${relativePath} t()`, match[2], inlineEnglish);
      }
    }
    // CD.tn("key", n, "one", "other")
    for (const match of source.matchAll(/\btn\(\s*(["'])([\w.]+)\1\s*,/g)) {
      const args = callArguments(source, match.index + match[0].indexOf("(") + 1);
      if (args.length < 4) {
        continue;
      }
      for (const [category, argument] of [
        ["one", args[2]],
        ["other", args[3]],
      ]) {
        const inlineEnglish = literalText(argument);
        if (inlineEnglish != null) {
          checkText(`${relativePath} tn()`, `${match[2]}.${category}`, inlineEnglish);
        }
      }
      used.add(match[2]);
    }
    if (filePath.endsWith(".html")) {
      scanShell(source, relativePath, english, checkText);
    }
  }
  for (const key of used) {
    if (!(key in english) && !notKeys.has(key) && /^[a-z]\w*\.[a-z]/i.test(key)) {
      const known =
        Object.keys(english).some((englishKey) => englishKey.startsWith(`${key}.`)) ||
        mainEnglish.pluralBases.has(key) ||
        /\.(json|bin|js|ts|tsx|css|html|png|jpg|webp|svg|mjs|txt)$/.test(key);
      // only report what reads like one of our namespaces
      const namespaces = new Set(
        Object.keys(english).map((englishKey) => englishKey.split(".")[0]),
      );
      if (!known && namespaces.has(key.split(".")[0])) {
        unknown.add(key);
      }
    }
  }
  const prefixList = [...prefixes];
  const unused = Object.keys(english).filter((key) => {
    const base = mainEnglish.pluralBases.has(key.replace(/\.\w+$/, ""))
      ? key.replace(/\.\w+$/, "")
      : key;
    if (used.has(base) || used.has(key)) {
      return false;
    }
    const firstSegment = base.slice(0, base.indexOf("."));
    if (extensionIds.includes(firstSegment) && suffixes.has(base.slice(firstSegment.length))) {
      return false;
    }
    for (const prefix of prefixList) {
      if (base.startsWith(prefix)) {
        return false;
      }
    }
    // a literal that names a group: "navbar.projectsMenu.universe" + ".title" in a template
    for (let i = base.lastIndexOf("."); i > 0; i = base.lastIndexOf(".", i - 1)) {
      if (used.has(base.slice(0, i)) && base.slice(0, i).includes(".")) {
        return false;
      }
    }
    return true;
  });
  return { drift, unknown, unused };
}

/** a dictionary of its own, of an extension or of a folder in lib: its keys are plain words, used as literals inside
 *  that folder, or in the shared components it hands its texts to, or that read its files */
export function unusedInExtension(
  name: string,
  { dir, sourceDir }: { dir: string; sourceDir: string },
  dictionary: FlatDictionary,
) {
  const unused: string[] = [];
  const own = walk(join(dir, ".."))
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  const reads = `"../${relative(sourceDir, join(dir, ".."))}/`;
  const shared = walk(join(sourceDir, "components"))
    .map((file) => ({ file, code: readFileSync(file, "utf8") }))
    .filter(
      ({ file, code }) =>
        own.includes(`../components/${basename(file, ".tsx")}"`) || code.includes(reads),
    )
    .map(({ code }) => code);
  const code = [own, ...shared].join("\n");
  // template prefixes (`p_${k}`, `p.${k}`), object keys (square: [...]) and `${k}D` description pairs count
  const templatePrefixes = [...code.matchAll(/[`{]\s*([\w.]+)\$\{|[^\w$.]([\w.]+)\$\{/g)].map(
    (match) => match[1] || match[2],
  );
  const isUsed = (key: string) =>
    new RegExp(`["'\`]${key.replace(/\./g, "\\.")}["'\`]|[{,\\s]${key}\\s*:`).test(code) ||
    templatePrefixes.some((prefix) => key.startsWith(prefix));
  for (const key of Object.keys(dictionary.strings)) {
    const base = dictionary.pluralBases.has(key.replace(/\.\w+$/, ""))
      ? key.replace(/\.\w+$/, "")
      : key;
    if (!isUsed(base) && !(base.endsWith("D") && isUsed(base.slice(0, -1)))) {
      unused.push(`${name}:${key}`);
    }
  }
  return unused;
}
