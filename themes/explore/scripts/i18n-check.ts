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
//                (#heroH1 / #heroP / #nfacts)
//   unknown      keys the source uses that en.json does not have
//   unused       en.json keys nothing references (literal "key", data-i, or a `prefix.${…}` template)
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { readManifests } from "./ext.ts";
import { expand, gameList, withGames } from "./games.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(root, "src");
const MAIN = join(SRC, "i18n/locales");
const CAT = ["zero", "one", "two", "few", "many", "other"];
const args = new Set(process.argv.slice(2));

type Dict = { d: Record<string, string>; pl: Set<string> };
type Report = {
  missing: string[];
  extra: string[];
  placeholder: string[];
  plural: string[];
};

const read = (f: string): Record<string, unknown> =>
  JSON.parse(readFileSync(f, "utf8"));
const isPlural = (v: unknown) =>
  v &&
  typeof v === "object" &&
  "other" in v &&
  Object.keys(v).every((k) => CAT.includes(k));
/** flatten to dotted keys; plural objects become k.one / k.other / …, their bases go into pl */
const flat = (
  o: Record<string, unknown>,
  p = "",
  out: Record<string, string> = {},
  pl = new Set<string>(),
): Dict => {
  for (const [k, v] of Object.entries(o)) {
    if (isPlural(v)) pl.add(p + k);
    if (v && typeof v === "object")
      flat(v as Record<string, unknown>, `${p + k}.`, out, pl);
    else out[p + k] = String(v ?? "");
  }
  return { d: out, pl };
};
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const same = (a: string[], b: string[]) =>
  a.length === b.length && a.every((x, i) => x === b[i]);
const cats = (tag: string): string[] => {
  try {
    return new Intl.PluralRules(tag).resolvedOptions().pluralCategories;
  } catch {
    return ["one", "other"];
  }
};
/** does category c hold exactly one number in this language? English "one" is just 1, but French
 *  "one" is 0, 1 and 1.5, Russian "one" 1, 21, 101…, Latvian "zero" 0 and 10–20: those need {n} */
const single = new Map<string, boolean>();
const onlyOne = (tag: string, c: string) => {
  const id = `${tag}:${c}`;
  if (!single.has(id)) {
    let hits = 0;
    try {
      const pr = new Intl.PluralRules(tag);
      for (const x of [
        ...Array.from({ length: 1001 }, (_, i) => i),
        ...[0.1, 0.5, 1.1, 1.5, 2.5, 21.5, 1e5, 1e6, 1e7],
      ])
        if (pr.select(x) === c && ++hits > 1) break;
    } catch {}
    single.set(id, hits === 1);
  }
  return single.get(id) === true;
};

/** compare one locale dictionary with English */
function compare(
  tag: string,
  en: Record<string, string>,
  enPl: Set<string>,
  loc: Dict,
): Report {
  const r: Report = { missing: [], extra: [], placeholder: [], plural: [] };
  const { d, pl } = loc;
  const need = cats(tag);
  const base = (k: string) => {
    const i = k.lastIndexOf(".");
    return i > 0 && CAT.includes(k.slice(i + 1)) && enPl.has(k.slice(0, i))
      ? k.slice(0, i)
      : null;
  };
  for (const k of Object.keys(en)) {
    if (base(k)) continue; // plural forms are checked per base below
    if (!d[k]) r.missing.push(k);
    else if (!same(ph(d[k]), ph(en[k])))
      r.placeholder.push(`${k}: {${ph(d[k])}} vs English {${ph(en[k])}}`);
  }
  for (const b of enPl) {
    if (!pl.has(b)) {
      r.missing.push(b);
      continue;
    }
    const want = ph(en[`${b}.other`]);
    for (const c of need) if (!d[`${b}.${c}`]) r.plural.push(`${b}.${c}`);
    for (const c of CAT) {
      const s = d[`${b}.${c}`];
      if (!s) continue;
      if (!need.includes(c)) r.extra.push(`${b}.${c} (${tag} has no "${c}")`);
      // only a form for exactly one number (German "one" is 1) may spell it out and leave {n} out
      const got = ph(s);
      const ok =
        same(got, want) ||
        (onlyOne(tag, c) &&
          same(
            got,
            want.filter((x) => x !== "n"),
          ));
      if (!ok) r.placeholder.push(`${b}.${c}: {${got}} vs English {${want}}`);
    }
  }
  for (const k of Object.keys(d)) if (!(k in en) && !base(k)) r.extra.push(k);
  return r;
}

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory())
      return /^(i18n|bench|node_modules)$/.test(f) ? [] : walk(p);
    return /\.(ts|tsx|html|svg|mjs)$/.test(f) ? [p] : [];
  });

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
  const ids = readdirSync(EXT).filter((n) =>
    existsSync(join(EXT, n, "manifest.ts")),
  );
  // a game's strings are part of the main dictionary
  const exts = ids.filter(
    (n) =>
      existsSync(join(EXT, n, "i18n/en.json")) && !gs.some((g) => g.id === n),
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
        ? compare(
            tag,
            en.d,
            en.pl,
            flat(name === "main" ? withGames(read(f), tag, gs) : read(f)),
          )
        : {
            missing: [`(no ${relative(root, f)})`],
            extra: [],
            placeholder: [],
            plural: [],
          };
      out.dicts.push({ dict: name, tag, ...r });
    }

  // ---- source: inline English, unknown and unused keys (main dictionary only)
  const en = enMain.d;
  const files = walk(SRC);
  const drift: string[] = [];
  const unknown = new Set<string>();
  const used = new Set<string>();
  const prefixes = new Set<string>();
  // `${id}.loadFail` (core/ext/host.ts): <extension id>.loadFail is used for every extension
  const suffixes = new Set<string>();
  // quoted strings (also inside templates) and template literals, each on their own
  const lits = [/"((?:\\.|[^"\\\n])*)"/g, /'((?:\\.|[^'\\\n])*)'/g];
  const tpl = /`((?:\\.|[^`\\])*)`/g;
  const unq = (s: string) => s.replace(/\\(.)/g, "$1");
  const ent = (s: string) =>
    s
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
  /** split a call's argument list at top-level commas, from just after "(" */
  const callArgs = (s: string, i: number) => {
    const a: string[] = [];
    let depth = 0;
    let q = "";
    let cur = "";
    for (; i < s.length; i++) {
      const c = s[i];
      if (q) {
        cur += c;
        if (c === "\\") cur += s[++i];
        else if (c === q) q = "";
        continue;
      }
      if (c === '"' || c === "'" || c === "`") q = c;
      else if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) {
        if (!depth) break;
        depth--;
      } else if (c === "," && !depth) {
        a.push(cur.trim());
        cur = "";
        continue;
      }
      cur += c;
    }
    if (cur.trim()) a.push(cur.trim());
    return a;
  };
  const str = (a: string | undefined) => {
    const m = a && /^(["'])((?:\\.|(?!\1).)*)\1$/s.exec(a);
    return m ? unq(m[2]) : a && /^`[^`$]*`$/.test(a) ? a.slice(1, -1) : null;
  };
  const wantText = (where: string, k: string, got: string) => {
    if (!(k in en)) unknown.add(`${k} (${where})`);
    else if (got !== en[k])
      drift.push(
        `${where}: ${k} = ${JSON.stringify(got)}, en.json ${JSON.stringify(en[k])}`,
      );
  };
  for (const f of files) {
    // the shell as the build writes it: its game lists expanded
    const s = f.endsWith(".html")
      ? expand(readFileSync(f, "utf8"), gs)
      : readFileSync(f, "utf8");
    const rel = relative(root, f);
    // every string literal that looks like a key, and template prefixes such as `games.${g}`
    for (const re of lits)
      for (const m of s.matchAll(re))
        if (
          /^[\w-]+(\.[\w-]+)+$/.test(m[1]) &&
          // a selector ("footer.site"), not a key
          !/(querySelector(All)?|closest|matches)\(\s*$/.test(
            s.slice(Math.max(0, m.index - 24), m.index),
          )
        )
          used.add(m[1]);
    // t(`list.units.${u}`, …) inside another template, which the backtick pairing below misses
    for (const m of s.matchAll(/\bt\(\s*`([\w.]+\.)\$\{/g)) prefixes.add(m[1]);
    for (const m of s.matchAll(tpl)) {
      if (/^[\w-]+(\.[\w-]+)+$/.test(m[1])) used.add(m[1]);
      const sx = /^\$\{\w+\}((?:\.[\w-]+)+)$/.exec(m[1]);
      if (sx) suffixes.add(sx[1]);
      // `p.${["a", "b"][i]}` names its keys: p.a and p.b, not the whole p namespace
      const arr = /^([\w.]+\.)\$\{\[([^\]]*)\]\[\w+\]\}$/.exec(m[1]);
      if (arr) {
        for (const w of arr[2].matchAll(/["'](\w+)["']/g))
          used.add(arr[1] + w[1]);
        continue;
      }
      for (const p of m[1].matchAll(/(?:^|[^\w.])(\w+(?:\.\w+)*\.?\w*)\$\{/g))
        if (p[1].includes(".")) prefixes.add(p[1]);
    }
    // English kept in a map next to its code ({"palette.nResults.one": "{n} result"}); a key-like
    // value is a ternary's other branch (c ? "a.b" : "c.d"), not English
    for (const m of s.matchAll(
      /["']([a-zA-Z]\w*(?:\.[\w-]+)+)["']\s*:\s*(["'])((?:\\.|(?!\2).)*)\2/g,
    ))
      if (m[1] in en && !/^[\w-]+(\.[\w-]+)+$/.test(m[3]))
        wantText(`${rel} map`, m[1], unq(m[3]));
    for (const m of s.matchAll(/data-i=("?)([\w.-]+)\1/g)) used.add(m[2]);
    for (const m of s.matchAll(/data-ia="([^"]+)"/g))
      for (const p of m[1].split(";")) used.add(p.split(":")[1]);
    // CD.t("key", "English") and the navmenu's t("key", "English")
    for (const m of s.matchAll(/\bt\(\s*(["'])([\w.]+)\1\s*,/g)) {
      const a = callArgs(s, m.index + m[0].indexOf("(") + 1);
      const e = str(a[1]);
      if (e != null) wantText(`${rel} t()`, m[2], e);
    }
    // CD.tn("key", n, "one", "other")
    for (const m of s.matchAll(/\btn\(\s*(["'])([\w.]+)\1\s*,/g)) {
      const a = callArgs(s, m.index + m[0].indexOf("(") + 1);
      if (a.length < 4) continue;
      for (const [c, x] of [
        ["one", a[2]],
        ["other", a[3]],
      ]) {
        const e = str(x);
        if (e != null) wantText(`${rel} tn()`, `${m[2]}.${c}`, e);
      }
      used.add(m[2]);
    }
    if (!f.endsWith(".html")) continue;
    // shell: <el data-i=key>English</el> (text-only elements), data-ia attributes, hero copies
    // and a sentence around an element, <p data-i=k>… <a data-p=link …>…</a> …</p>, whose
    // en.json string has {link} where the element goes (boot/i18n.ts fix())
    const pEl = /<(\w+)\b[^>]*\bdata-p=("?)(\w+)\2[^>]*>[^<]*<\/\1>/g;
    for (const m of s.matchAll(
      /<(\w+)\b([^>]*)>((?:[^<]*<(\w+)\b[^>]*\bdata-p=[^>]*>[^<]*<\/\4>)*[^<]*)<\/\1>/g,
    )) {
      const k = /\bdata-i=("?)([\w.-]+)\1/.exec(m[2])?.[2];
      if (k)
        wantText(
          `${rel} data-i`,
          k,
          ent(m[3].replace(pEl, "{$3}").replace(/\s+/g, " ").trim()),
        );
    }
    for (const m of s.matchAll(/<\w+\b[^>]*>/g)) {
      const tag = m[0];
      const attr = (n: string) =>
        new RegExp(`\\s${n}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`).exec(tag);
      const ia = attr("data-ia");
      if (ia)
        for (const p of (ia[1] ?? ia[2] ?? ia[3]).split(";")) {
          const [at, k] = p.split(":");
          const v = attr(at);
          if (v) wantText(`${rel} data-ia`, k, ent(v[1] ?? v[2] ?? v[3]));
        }
      const id = attr("id")?.slice(1).find(Boolean);
      // data-<game> is the game's copy, data-v<view> a tool view's (vbin, vcdn, vdocs)
      const g = (n: string) => `games.${n}` in en;
      const map: ((n: string) => string) | null =
        id === "heroH1"
          ? (n: string) => (g(n) ? `games.${n}` : `tools.${n.slice(1)}`)
          : id === "heroP"
            ? (n: string) =>
                g(n) || n === "hub" ? `hero.${n}` : `views.${n.slice(1)}`
            : id === "nfacts"
              ? (n: string) => `nf.${n}`
              : null;
      if (map)
        for (const a of tag.matchAll(
          /\sdata-([\w-]+)=(?:"([^"]*)"|([^\s>]+))/g,
        ))
          if (!/^(i|ia)$/.test(a[1]))
            wantText(
              `${rel} #${id} data-${a[1]}`,
              map(a[1]),
              ent(a[2] ?? a[3]),
            );
    }
  }
  for (const k of used)
    if (!(k in en) && !cmds.has(k) && /^[a-z]\w*\.[a-z]/i.test(k)) {
      const known =
        Object.keys(en).some((e) => e.startsWith(`${k}.`)) ||
        enMain.pl.has(k) ||
        /\.(json|bin|js|ts|tsx|css|html|png|jpg|webp|svg|mjs|txt)$/.test(k);
      // only report what reads like one of our namespaces
      const ns = new Set(Object.keys(en).map((e) => e.split(".")[0]));
      if (!known && ns.has(k.split(".")[0])) unknown.add(k);
    }
  const pre = [...prefixes];
  const unused = Object.keys(en).filter((k) => {
    const b = enMain.pl.has(k.replace(/\.\w+$/, ""))
      ? k.replace(/\.\w+$/, "")
      : k;
    if (used.has(b) || used.has(k)) return false;
    const x = b.slice(0, b.indexOf("."));
    if (ids.includes(x) && suffixes.has(b.slice(x.length))) return false;
    for (const p of pre) if (b.startsWith(p)) return false;
    // a literal that names a group: "navbar.projectsMenu.universe" + ".title" in a template
    for (let i = b.lastIndexOf("."); i > 0; i = b.lastIndexOf(".", i - 1))
      if (used.has(b.slice(0, i)) && b.slice(0, i).includes(".")) return false;
    return true;
  });
  // an extension's own dictionary: its keys are plain words, used as literals inside its folder
  for (const { name, dir, en: e } of dicts.slice(1)) {
    const src = walk(join(dir, ".."))
      .map((f) => readFileSync(f, "utf8"))
      .join("\n");
    // template prefixes (`p_${k}`), object keys (square: [...]) and `${k}D` description pairs count
    const tp = [...src.matchAll(/[`{]\s*(\w+)\$\{|[^\w$](\w+)\$\{/g)].map(
      (m) => m[1] || m[2],
    );
    const has = (b: string) =>
      new RegExp(
        `["'\`]${b.replace(/\./g, "\\.")}["'\`]|[{,\\s]${b}\\s*:`,
      ).test(src) || tp.some((p) => b.startsWith(p));
    for (const k of Object.keys(e.d)) {
      const b = e.pl.has(k.replace(/\.\w+$/, "")) ? k.replace(/\.\w+$/, "") : k;
      if (!has(b) && !(b.endsWith("D") && has(b.slice(0, -1))))
        unused.push(`${name}:${k}`);
    }
  }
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
      console.log(
        `locale tags that are not canonical BCP 47: ${o.badTags.join(", ")}`,
      );
    for (const r of o.dicts) {
      if (
        !r.missing.length &&
        !r.extra.length &&
        !r.placeholder.length &&
        !r.plural.length
      )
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
