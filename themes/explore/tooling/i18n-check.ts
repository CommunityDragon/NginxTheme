// Translation check. `npm run i18n:check` prints every problem; `-- --strict` exits 1 when there is
// one (CI, or before a release); `--summary` prints one line (the build runs it, it never fails it).
//
// Dictionaries: src/i18n/locales/<tag>.json (the main one, nested, with the games' i18n/<tag>.json
// merged in as the build does) and an extension's own src/extensions/<id>/i18n/<tag>.json (bin,
// cdn, docs: flat). English is the source; for every other locale it reports
//   missing      keys English has and the locale lacks (or leaves empty)
//   extra        keys the locale has and English lacks (the build drops them)
//   placeholder  {name} sets that differ from English
//   plural       plural categories Intl.PluralRules needs for the language that the locale lacks.
//                A plural is an object of CLDR categories, { "one": "{n} file", "other": "{n} files" };
//                ru/pl/cs need few and many, ja/ko/zh/th/vi/id only other. Every form keeps {n},
//                except one that covers exactly one number in that language (de/en "one" is 1;
//                fr/pt-BR "one" also covers 0 and 1.5, ru "one" 21 and 101).
// and over the source (English only):
//   drift        inline English that differs from en.json: CD.t("key", "English"), CD.tn("key", n,
//                "one", "other"), a shell [data-i] element's text (a [data-p=name] child inside it
//                counts as {name}), [data-ia] attribute values, and the hero's data-* copies
//                (#heroH1 / #heroP / #nfacts / #erracts)
//   unknown      keys the source uses that en.json does not have
//   unused       en.json keys nothing references (literal "key", data-i, or a `prefix.${…}` template)
// Its parts are in tooling/i18n/: compare-locales.ts the dictionaries, scan-source.ts and
// scan-shell.ts the source.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { gameList, withGames } from "./extensions/games.ts";
import { readManifests } from "./extensions/manifests.ts";
import { compare, flat, type Report, read } from "./i18n/compare-locales.ts";
import { scanSource, unusedInExtension } from "./i18n/scan-source.ts";
import { walk } from "./i18n/source-text.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(root, "src");
const MAIN = join(SRC, "i18n/locales");
const args = new Set(process.argv.slice(2));

export async function check() {
  const out = {
    langs: [] as string[],
    badTags: [] as string[],
    dicts: [] as (Report & { dict: string; tag: string })[],
    source: {
      drift: [] as string[],
      unknown: [] as string[],
      unused: [] as string[],
    },
  };
  const gs = gameList(SRC, await readManifests(SRC));
  const enMain = flat(withGames(read(join(MAIN, "en.json")), "en", gs));
  const tags = readdirSync(MAIN)
    .filter((f) => f.endsWith(".json"))
    .map((f) => basename(f, ".json"))
    .sort();
  out.langs = tags;
  const bad = tags.filter((t) => {
    try {
      return Intl.getCanonicalLocales(t)[0] !== t;
    } catch {
      return true;
    }
  });
  out.badTags = bad;
  const EXT = join(SRC, "extensions");
  const ids = readdirSync(EXT).filter((n) => existsSync(join(EXT, n, "manifest.ts")));
  // a game's strings are part of the main dictionary
  const exts = ids.filter(
    (n) => existsSync(join(EXT, n, "i18n/en.json")) && !gs.some((g) => g.id === n),
  );
  // command ids ("search.open") look like keys but are not
  const cmds = new Set(
    ids.flatMap((n) =>
      [
        ...readFileSync(join(EXT, n, "manifest.ts"), "utf8").matchAll(
          /\{\s*id:\s*["']([\w.-]+)["']/g,
        ),
      ].map((m) => m[1]),
    ),
  );
  const dicts = [
    { name: "main", dir: MAIN, en: enMain },
    ...exts.map((n) => {
      const dir = join(SRC, "extensions", n, "i18n");
      return { name: n, dir, en: flat(read(join(dir, "en.json"))) };
    }),
  ];
  for (const { name, dir, en } of dicts)
    for (const tag of tags) {
      if (tag === "en") continue;
      const f = join(dir, `${tag}.json`);
      const r: Report = existsSync(f)
        ? compare(tag, en.d, en.pl, flat(name === "main" ? withGames(read(f), tag, gs) : read(f)))
        : {
            missing: [`(no ${relative(root, f)})`],
            extra: [],
            placeholder: [],
            plural: [],
          };
      out.dicts.push({ dict: name, tag, ...r });
    }

  // ---- source: inline English, unknown and unused keys (main dictionary only)
  // the game tables (shared/games/<id>/) name their keys too: the landing's groups and captions
  const files = [...walk(SRC), ...gs.flatMap((g) => walk(g.dir))];
  const { drift, unknown, unused } = scanSource(root, files, gs, enMain, ids, cmds);
  for (const { name, dir, en } of dicts.slice(1)) unused.push(...unusedInExtension(name, dir, en));
  out.source = { drift, unknown: [...unknown].sort(), unused };
  return out;
}

const tally = (o: Awaited<ReturnType<typeof check>>) => {
  const t = { missing: 0, extra: 0, placeholder: 0, plural: 0 };
  for (const r of o.dicts)
    for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += r[k].length;
  return t;
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const o = await check();
  const t = tally(o);
  const s = o.source;
  const n =
    t.missing +
    t.extra +
    t.placeholder +
    t.plural +
    s.drift.length +
    s.unknown.length +
    s.unused.length +
    o.badTags.length;
  if (args.has("--summary")) {
    const per = o.langs
      .filter((l) => l !== "en")
      .map((l) => {
        const m = o.dicts
          .filter((r) => r.tag === l)
          .reduce((a, r) => a + r.missing.length + r.plural.length, 0);
        return m ? `${l} ${m}` : "";
      })
      .filter(Boolean);
    console.log(
      `\ni18n: ${o.langs.length} languages · ${t.missing} missing · ${t.plural} plural forms missing · ${t.extra} extra · ${t.placeholder} placeholder · ${s.drift.length} drift · ${s.unknown.length} unknown · ${s.unused.length} unused${n ? "  (npm run i18n:check)" : ""}`,
    );
    if (per.length) console.log(`  untranslated: ${per.join(", ")}`);
  } else {
    const list = (title: string, xs: string[]) => {
      if (!xs.length) return;
      console.log(`  ${title} (${xs.length})`);
      for (const x of xs) console.log(`    ${x}`);
    };
    if (o.badTags.length)
      console.log(`locale tags that are not canonical BCP 47: ${o.badTags.join(", ")}`);
    for (const r of o.dicts) {
      if (!r.missing.length && !r.extra.length && !r.placeholder.length && !r.plural.length)
        continue;
      console.log(`${r.dict} ${r.tag}`);
      list("missing", r.missing);
      list("plural forms missing", r.plural);
      list("extra", r.extra);
      list("placeholder", r.placeholder);
    }
    console.log("source");
    list("inline English that differs from en.json", s.drift);
    list("keys not in en.json", s.unknown);
    list("unused en.json keys", s.unused);
    console.log(
      `\n${o.langs.length} languages (${o.langs.join(", ")}): ${t.missing} missing, ${t.plural} plural forms missing, ${t.extra} extra, ${t.placeholder} placeholder, ${s.drift.length} drift, ${s.unknown.length} unknown, ${s.unused.length} unused`,
    );
  }
  if (args.has("--strict") && n) process.exit(1);
}
