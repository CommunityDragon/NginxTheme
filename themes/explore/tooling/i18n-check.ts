// Translation check. `npm run i18n:check` prints every problem; `-- --strict` exits 1 when there is
// one (CI, or before a release); `--summary` prints one line (the build runs it, never failing).
//
// Dictionaries: src/i18n/locales/<tag>.json (the main one, nested, with the games' i18n/<tag>.json
// merged in as the build does) and an extension's own src/extensions/<id>/i18n/<tag>.json (bin,
// cdn, docs: flat), the words that say what changed (src/lib/changes/i18n), and those of the
// animations' names (src/lib/character/words). English is the
// source; for every other locale it reports
//   missing      keys English has and the locale lacks (or leaves empty)
//   extra        keys the locale has and English lacks (the build drops them)
//   placeholder  {name} sets that differ from English
//   plural       plural categories Intl.PluralRules needs for the language that the locale lacks.
//                A plural is an object of CLDR categories:
//                { "one": "{n} file", "other": "{n} files" }; ru/pl/cs need few and many,
//                ja/ko/zh/th/vi/id only other. Every form keeps {n}, except one that covers
//                exactly one number in that language (de/en "one" is 1; fr/pt-BR "one" also
//                covers 0 and 1.5, ru "one" 21 and 101).
// and over the source (English only):
//   drift        inline English that differs from en.json: CD.t("key", "English"), CD.tn("key", n,
//                "one", "other"), a shell [data-i] element's text (a [data-p=name] child inside it
//                counts as {name}), [data-ia] attribute values, and the hero's data-* copies
//                (#heroH1 / #heroP / #nfacts / #erracts), and the names of pages (#tearName)
//   unknown      keys the source uses that en.json does not have
//   unused       en.json keys nothing references (literal "key", data-i, or a `prefix.${…}`
//                template)
// Its parts are in tooling/i18n/: compare-locales.ts the dictionaries, scan-source.ts and
// scan-shell.ts the source.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { PLACES, TRIGGERS } from "../src/core/ext/tables.ts";
import { gameList, withGames } from "./extensions/games.ts";
import { readManifests } from "./extensions/manifests.ts";
import { compare, flatten, type Report, readJson } from "./i18n/compare-locales.ts";
import { scanSource, unusedInExtension } from "./i18n/scan-source.ts";
import { walk } from "./i18n/source-text.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const SOURCE_DIR = join(root, "src");
const MAIN = join(SOURCE_DIR, "i18n/locales");
const args = new Set(process.argv.slice(2));
/** keys the run-time extensions read (window.CDE: the tag script nginx adds, not in this repo), so
 *  nothing here references them: Support us */
const RUN_TIME_KEYS = new Set(["navbar.supportUs"]);

/** checks the dictionaries and the source and prints the problems (see the header) */
export async function check() {
  const out = {
    langs: [] as string[],
    badTags: [] as string[],
    dictionaryReports: [] as (Report & { dictionary: string; tag: string })[],
    source: {
      drift: [] as string[],
      unknown: [] as string[],
      unused: [] as string[],
    },
  };
  const games = gameList(SOURCE_DIR, await readManifests(SOURCE_DIR));
  const mainEnglish = flatten(withGames(readJson(join(MAIN, "en.json")), "en", games));
  const tags = readdirSync(MAIN)
    .filter((name) => name.endsWith(".json"))
    .map((name) => basename(name, ".json"))
    .sort();
  out.langs = tags;
  const nonCanonical = tags.filter((tag) => {
    try {
      return Intl.getCanonicalLocales(tag)[0] !== tag;
    } catch {
      return true;
    }
  });
  out.badTags = nonCanonical;
  const extensionsDir = join(SOURCE_DIR, "extensions");
  const extensionIds = readdirSync(extensionsDir).filter((name) =>
    existsSync(join(extensionsDir, name, "manifest.ts")),
  );
  // a game's strings are part of the main dictionary
  const withOwnDictionary = extensionIds.filter(
    (name) =>
      existsSync(join(extensionsDir, name, "i18n/en.json")) &&
      !games.some((game) => game.id === name),
  );
  // place, trigger and command names ("view.center", "list.view", "search.open") look like keys
  // but are not
  const notKeys = new Set([
    ...Object.keys(PLACES),
    ...Object.keys(TRIGGERS),
    ...extensionIds.flatMap((name) =>
      [
        ...readFileSync(join(extensionsDir, name, "manifest.ts"), "utf8").matchAll(
          /["']([\w-]+\.[\w.-]+)["']\s*:/g,
        ),
      ].map((match) => match[1]),
    ),
  ]);
  const dictionaries = [
    { name: "main", dir: MAIN, english: mainEnglish },
    ...withOwnDictionary.map((name) => {
      const dir = join(SOURCE_DIR, "extensions", name, "i18n");
      return { name, dir, english: flatten(readJson(join(dir, "en.json"))) };
    }),
    // the page in a frame on somebody else's page
    {
      name: "frame",
      dir: join(SOURCE_DIR, "embed/i18n"),
      english: flatten(readJson(join(SOURCE_DIR, "embed/i18n/en.json"))),
    },
    // what changed on a thing, for its page and for those of the patches
    {
      name: "change words",
      dir: join(SOURCE_DIR, "lib/changes/i18n"),
      english: flatten(readJson(join(SOURCE_DIR, "lib/changes/i18n/en.json"))),
    },
  ];
  // the words that the names of animations are made of, which no code has by their keys
  const clipWords = join(SOURCE_DIR, "lib/character/words");
  const clips = {
    name: "clip names",
    dir: clipWords,
    english: flatten(readJson(join(clipWords, "en.json"))),
  };
  for (const { name, dir, english } of [...dictionaries, clips]) {
    for (const tag of tags) {
      if (tag === "en") {
        continue;
      }
      const file = join(dir, `${tag}.json`);
      const report: Report = existsSync(file)
        ? compare(
            tag,
            english.strings,
            english.pluralBases,
            flatten(name === "main" ? withGames(readJson(file), tag, games) : readJson(file)),
          )
        : {
            missing: [`(no ${relative(root, file)})`],
            extra: [],
            placeholder: [],
            plural: [],
          };
      out.dictionaryReports.push({ dictionary: name, tag, ...report });
    }
  }

  // ---- source: inline English, unknown and unused keys (main dictionary only)
  // the game tables (shared/games/<id>/) name their keys too: the landing's groups and captions
  const files = [...walk(SOURCE_DIR), ...games.flatMap((game) => walk(game.dir))];
  const { drift, unknown, unused } = scanSource(
    root,
    files,
    games,
    mainEnglish,
    extensionIds,
    notKeys,
  );
  for (const { name, dir, english } of dictionaries.slice(1)) {
    unused.push(...unusedInExtension(name, { dir, sourceDir: SOURCE_DIR }, english));
  }
  out.source = {
    drift,
    unknown: [...unknown].sort(),
    unused: unused.filter((key) => !RUN_TIME_KEYS.has(key)),
  };
  return out;
}

const tally = (result: Awaited<ReturnType<typeof check>>) => {
  const totals = { missing: 0, extra: 0, placeholder: 0, plural: 0 };
  for (const report of result.dictionaryReports) {
    for (const field of Object.keys(totals) as (keyof typeof totals)[]) {
      totals[field] += report[field].length;
    }
  }
  return totals;
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = await check();
  const totals = tally(result);
  const source = result.source;
  const problems =
    totals.missing +
    totals.extra +
    totals.placeholder +
    totals.plural +
    source.drift.length +
    source.unknown.length +
    source.unused.length +
    result.badTags.length;
  if (args.has("--summary")) {
    const untranslatedLangs = result.langs
      .filter((lang) => lang !== "en")
      .map((lang) => {
        const untranslated = result.dictionaryReports
          .filter((report) => report.tag === lang)
          .reduce((sum, report) => sum + report.missing.length + report.plural.length, 0);
        return untranslated ? `${lang} ${untranslated}` : "";
      })
      .filter(Boolean);
    console.log(
      `\ni18n: ${result.langs.length} languages · ${totals.missing} missing · ${totals.plural} plural forms missing · ${totals.extra} extra · ${totals.placeholder} placeholder · ${source.drift.length} drift · ${source.unknown.length} unknown · ${source.unused.length} unused${problems ? "  (npm run i18n:check)" : ""}`,
    );
    if (untranslatedLangs.length) {
      console.log(`  untranslated: ${untranslatedLangs.join(", ")}`);
    }
  } else {
    const list = (title: string, items: string[]) => {
      if (!items.length) {
        return;
      }
      console.log(`  ${title} (${items.length})`);
      for (const item of items) {
        console.log(`    ${item}`);
      }
    };
    if (result.badTags.length) {
      console.log(`locale tags that are not canonical BCP 47: ${result.badTags.join(", ")}`);
    }
    for (const report of result.dictionaryReports) {
      if (
        !report.missing.length &&
        !report.extra.length &&
        !report.placeholder.length &&
        !report.plural.length
      ) {
        continue;
      }
      console.log(`${report.dictionary} ${report.tag}`);
      list("missing", report.missing);
      list("plural forms missing", report.plural);
      list("extra", report.extra);
      list("placeholder", report.placeholder);
    }
    console.log("source");
    list("inline English that differs from en.json", source.drift);
    list("keys not in en.json", source.unknown);
    list("unused en.json keys", source.unused);
    console.log(
      `\n${result.langs.length} languages (${result.langs.join(", ")}): ${totals.missing} missing, ${totals.plural} plural forms missing, ${totals.extra} extra, ${totals.placeholder} placeholder, ${source.drift.length} drift, ${source.unknown.length} unknown, ${source.unused.length} unused`,
    );
  }
  if (args.has("--strict") && problems) {
    process.exit(1);
  }
}
