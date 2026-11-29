// Vite plugin that turns the bundle into the two files nginx concatenates around its
// fancyindex output (dist/nginx-before.html, dist/nginx-after.html) plus hashed assets
// under dist/v5/. Everything here runs at build time only.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { minify } from "terser";
import { type Plugin, transformWithEsbuild } from "vite";
import {
  bootDefine,
  coreModule,
  EXT_IDS,
  extDir,
  infoModule,
  type Manifests,
  metaModule,
  readManifests,
} from "./ext";
import {
  bootImages,
  bootSource,
  expand,
  type G,
  GAME_IDS,
  gameCss,
  gameList,
  landModule,
  seoModule,
  verModule,
  withGames,
} from "./games";

const root = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(root, "src");
const IMG_DIR = join(SRC, "assets/img");
const LOCALES = join(SRC, "i18n/locales");
const LANG_CSS = join(SRC, "i18n/lang.css");
const BASE = "/.theme/";
/** namespaces the game-data view extensions load themselves (champion/kit.tsx words(), through a
 *  `<locale>.json?words` import that load() below trims to them), so they stay out of the blocking
 *  dictionaries and the shared English chunk */
const WORDS = ["champion", "runes", "emblem", "tftplan"];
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
 *  the 404 page. They block like the rest, but from a second file (<lang>.n.<hash>.js) that boot.ts
 *  writes only on pages that show them, so the dictionary every page blocks on stays small */
const COND = /^(notice|nf)\./;
export const EN_ID = "virtual:cd-en";
/** CLDR plural categories. A plural is an object of them with at least "other":
 *  "nFiles": { "one": "{n} file", "other": "{n} files" } -> nFiles.one, nFiles.other */
const CATS = new Set(["zero", "one", "two", "few", "many", "other"]);

type Dict = Record<string, string>;
type Json = Record<string, unknown>;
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
const readJson = (lang: string): Json =>
  JSON.parse(readFileSync(join(LOCALES, `${lang}.json`), "utf8"));
const noExport = (js: string) => js.replace(/export\s*\{\s*\};?/g, "").trim();
const hash6 = (s: string | Buffer) =>
  createHash("sha256").update(s).digest("hex").slice(0, 6);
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
        ls.some(
          ([, l]) =>
            t === l.toLowerCase() || t.startsWith(`${l.toLowerCase()}-`),
        )
      );
    })
    .join("");
};

/** whitespace between tags that spans a newline is dropped; same-line spaces are kept */
const squash = (html: string) =>
  html
    .replace(/<!--(?!\[)[\s\S]*?-->/g, "")
    .replace(/>\s*\n\s*</g, "><")
    .replace(/\n\s*/g, " ")
    .trim();

const VIRTUAL = new Set([
  EN_ID,
  ...Object.values(EXT_IDS),
  ...Object.values(GAME_IDS),
]);

type Watch = { addWatchFile(f: string): void };

export default function theme(): Plugin[] {
  let watch = false;
  /** src/extensions/<id>/manifest.ts, read again at the start of every build (scripts/ext.ts) */
  let ms: Manifests = new Map();
  /** the games among them (scripts/games.ts) */
  let gs: G[] = [];
  const watchManifests = (ctx: Watch) => {
    ctx.addWatchFile(extDir(SRC));
    for (const id of ms.keys())
      ctx.addWatchFile(join(extDir(SRC), id, "manifest.ts"));
  };
  // a game's folder (its images) and strings
  const watchGames = (ctx: Watch) => {
    watchManifests(ctx);
    for (const g of gs) {
      ctx.addWatchFile(g.dir);
      const i = join(g.dir, "i18n");
      if (existsSync(i))
        for (const f of readdirSync(i)) ctx.addWatchFile(join(i, f));
    }
  };
  /** a language's main dictionary with the games' strings merged in */
  const dict = (lang: string) => withGames(readJson(lang), lang, gs);
  const locale = (lang: string): Dict => flat(dict(lang));
  const main: Plugin = {
    name: "cd-theme",
    config: (_c, env) => {
      watch = env.mode === "development";
    },
    async buildStart() {
      ms = await readManifests(SRC);
      gs = gameList(SRC, ms);
      watchManifests(this);
    },
    resolveId: (id) => (VIRTUAL.has(id) ? `\0${id}` : null),
    // `vite build --watch` keeps a module's transform while its source is unchanged, so its
    // import.meta.glob would never see a language file added (or renamed) after the start. Each
    // glob's directory becomes a transform dependency: a file appearing or going there re-runs it.
    transform(code, id) {
      if (!watch || !code.includes("import.meta.glob")) return null;
      for (const m of code.matchAll(
        /import\.meta\.glob(?:<[^>]*>)?\(\s*(\[[^\]]*\]|"[^"]*"|'[^']*')/g,
      ))
        for (const [, p] of m[1].matchAll(/["'](\.\.?\/[^"']*\*[^"']*)["']/g))
          this.addWatchFile(
            join(
              dirname(id.split("?")[0]),
              p.slice(0, p.lastIndexOf("/", p.indexOf("*"))),
            ),
          );
      return null;
    },
    load(id) {
      // a locale's view words: only the WORDS namespaces (JSON; Vite's json plugin makes the module)
      if (id.endsWith(".json?words")) {
        const file = id.slice(0, -6);
        this.addWatchFile(file);
        const o = JSON.parse(readFileSync(file, "utf8"));
        return JSON.stringify(
          Object.fromEntries(WORDS.filter((k) => k in o).map((k) => [k, o[k]])),
        );
      }
      if (id === `\0${EXT_IDS.core}`) {
        watchGames(this);
        this.addWatchFile(join(LOCALES, "en.json"));
        const en = locale("en");
        const fail: Record<string, string> = {};
        for (const x of ms.keys())
          if (en[`${x}.loadFail`]) fail[x] = en[`${x}.loadFail`];
        return coreModule(ms, fail);
      }
      if (id === `\0${EXT_IDS.meta}`) {
        watchManifests(this);
        return metaModule(ms);
      }
      if (id === `\0${EXT_IDS.info}`) {
        watchManifests(this);
        return infoModule(ms);
      }
      if (id === `\0${GAME_IDS.seo}`) {
        watchGames(this);
        return seoModule(gs);
      }
      if (id === `\0${GAME_IDS.ver}`) {
        watchManifests(this);
        return verModule(gs);
      }
      if (id === `\0${GAME_IDS.land}`) {
        watchGames(this);
        return landModule(gs);
      }
      if (id !== `\0${EN_ID}`) return null;
      this.addWatchFile(join(LOCALES, "en.json"));
      watchGames(this);
      // palette.* (src/extensions/search) and seo.* (src/core/seo.ts) carry their English inline (CD.t)
      const en = Object.fromEntries(
        Object.entries(locale("en")).filter(
          ([k]) => !/^(palette|seo)\./.test(k),
        ),
      );
      return `export default ${JSON.stringify(en)}`;
    },
    async generateBundle(_o, bundle) {
      const files = [
        "shell/before.html",
        "shell/after.html",
        "shell/nf.html",
        "shell/sprite.svg",
        "boot/boot.ts",
        "boot/i18n.ts",
      ];
      for (const f of files) this.addWatchFile(join(SRC, f));
      this.addWatchFile(LANG_CSS);
      watchGames(this);

      // 1. images: v5/<name>.<hash>.<ext>; a game's art, badge and tile as art-<id>, badge-<id>, tile-<id>
      const img: Record<string, string> = {};
      const emit = (name: string, file: string) => {
        const buf = readFileSync(file);
        const fileName = `v5/${name}.${hash6(buf)}${extname(file)}`;
        this.emitFile({ type: "asset", fileName, source: buf });
        img[name] = BASE + fileName;
      };
      for (const f of readdirSync(IMG_DIR))
        emit(basename(f, extname(f)), join(IMG_DIR, f));
      for (const g of gs)
        for (const k of ["art", "badge", "tile"]) {
          const f = join(g.dir, `${k}.webp`);
          if (existsSync(f)) emit(`${k}-${g.id}`, f);
        }

      // 2. one blocking dictionary script per non-English locale (every src/i18n/locales/*.json:
      // dropping a file in adds the language, boot.ts matches it through __I18N__)
      const enJson = dict("en");
      const en = flat(enJson);
      const pl = plurals(enJson);
      const tr = await transformWithEsbuild(
        readFileSync(join(SRC, "boot/i18n.ts"), "utf8"),
        "i18n.ts",
        { minify: true, target: "es2019" },
      );
      const i18n: Record<string, string> = {};
      const codes: Record<string, string> = {};
      const ncodes: Record<string, string> = {};
      // A namespace named after an extension (src/extensions/<id>/) holds strings only that lazy
      // extension renders: they go into a second, lazy file (CD.X) that core/ext/host.ts merges into
      // CD.L before activating one, so the blocking dictionary stays small as extensions add strings.
      // Keys the shell or boot script reference (data-i, data-ia, "key") stay blocking, except
      // SHELL_LAZY, and so do CORE_EXT.
      const isl = new Set([...readdirSync(extDir(SRC)), ...LAZY_NS]);
      const shell = files
        .map((f) => expand(readFileSync(join(SRC, f), "utf8"), gs))
        .join("\n");
      const lazy = (k: string) =>
        SHELL_LAZY.test(k) ||
        (isl.has(k.split(".")[0]) &&
          !CORE_EXT.test(k) &&
          !new RegExp(`[=:"']${k.replace(/\./g, "\\.")}(?![\\w.])`).test(
            shell,
          ));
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
        const d = locale(lang);
        const cats = new Intl.PluralRules(lang).resolvedOptions()
          .pluralCategories;
        const keys = [
          ...plain,
          ...[...pl].flatMap((b) => cats.map((c) => `${b}.${c}`)),
        ];
        // keys English lacks (renamed, misspelt, or a plural form the language has no use for)
        // never ship; npm run i18n:check lists them, the build only counts them
        const want = new Set(keys);
        const extra = Object.keys(d).filter((k) => !want.has(k));
        if (extra.length)
          this.warn(
            `${f}: ${extra.length} key(s) not in en.json, dropped: ${extra.slice(0, 5).join(", ")}${extra.length > 5 ? ", …" : ""}`,
          );
        const L: Dict = {};
        const X: Dict = {};
        const N: Dict = {};
        for (const k of keys) {
          const b = base(k);
          if (d[k] && (b || d[k] !== en[k]))
            (lazy(b || k) ? X : COND.test(k) ? N : L)[k] = d[k];
        }
        // the language's typography rides along under a key no string uses (boot/i18n.ts)
        const sty = langCss(lang);
        if (sty) L["~css"] = sty;
        const xcode = `export default ${JSON.stringify(X)};\n`;
        const xName = `v5/i18n/${lang}.x.${hash6(xcode)}.js`;
        this.emitFile({ type: "asset", fileName: xName, source: xcode });
        codes[lang] =
          `(function(L){${noExport(tr.code)}})(${JSON.stringify(L)});CD.X=${JSON.stringify(BASE + xName)};\n`;
        // runs right after the main file (same document.write), before <body> is parsed
        ncodes[lang] = `CD.L&&Object.assign(CD.L,${JSON.stringify(N)});\n`;
      }
      // One hash over all of them: __I18N__ (inline on every page) then repeats a single value,
      // which compresses to almost nothing however many languages there are. A visitor only ever
      // fetches their own language, so a change elsewhere costs them one re-download of ~2 KB.
      const h = hash6(
        Object.values(codes).join("") + Object.values(ncodes).join(""),
      );
      for (const [lang, source] of Object.entries(codes)) {
        this.emitFile({
          type: "asset",
          fileName: `v5/i18n/${lang}.${h}.js`,
          source,
        });
        this.emitFile({
          type: "asset",
          fileName: `v5/i18n/${lang}.n.${h}.js`,
          source: ncodes[lang],
        });
        // boot builds the URLs: /.theme/v5/i18n/<lang>.<hash>.js and <lang>.n.<hash>.js
        i18n[lang] = h;
      }

      // 3. entry chunk + its CSS
      const core = Object.values(bundle).find(
        (c) => c.type === "chunk" && c.isEntry && c.name === "core",
      );
      if (core?.type !== "chunk") throw new Error("core entry missing");
      const css = [...(core.viteMetadata?.importedCss ?? [])];
      if (css.length !== 1)
        throw new Error(`expected one CSS file, got ${css.length}`);

      // 4. inline boot script (theme, page type, locale) with the asset maps baked in
      const bootImg = Object.fromEntries(
        bootImages(gs).map((k) => [k, img[k]]),
      );
      const boot = await transformWithEsbuild(
        bootSource(readFileSync(join(SRC, "boot/boot.ts"), "utf8"), gs),
        "boot.ts",
        {
          minify: true,
          target: "es2019",
          define: {
            __I18N__: JSON.stringify(i18n),
            __IMG__: JSON.stringify(bootImg),
            __DEV__: String(watch),
            __EXT__: bootDefine(ms),
          },
        },
      );

      // terser squeezes a few dozen more bytes out of esbuild's output; the boot script is on every page
      const bootJs = (
        await minify(`(()=>{${noExport(boot.code)}})()`, {
          ecma: 2020,
          compress: { passes: 3, unsafe_arrows: true },
          format: { comments: false },
        })
      ).code as string;

      const sprite = squash(
        readFileSync(join(SRC, "shell/sprite.svg"), "utf8"),
      );
      const nf = squash(readFileSync(join(SRC, "shell/nf.html"), "utf8"));
      const fill = (html: string, nfHtml = "") =>
        squash(expand(html, gs))
          .replace("%NF%", () => nfHtml)
          .replace("%BOOT%", () => bootJs)
          .replace("%SPRITE%", () => sprite)
          .replaceAll("%CSS%", BASE + css[0])
          .replaceAll("%CORE%", BASE + core.fileName)
          .replace(/%img:([\w-]+)%/g, (_m, k: string) => {
            if (!img[k]) throw new Error(`unknown image ${k}`);
            return img[k];
          });
      const beforeSrc = readFileSync(join(SRC, "shell/before.html"), "utf8");
      const before = fill(beforeSrc);
      if (!/<h1 id="?path"?[^>]*>$/.test(before))
        throw new Error(
          "nginx-before.html must end with the open <h1 id=path>",
        );
      this.emitFile({
        type: "asset",
        fileName: "nginx-before.html",
        source: before,
      });
      const after = fill(readFileSync(join(SRC, "shell/after.html"), "utf8"));
      this.emitFile({
        type: "asset",
        fileName: "nginx-after.html",
        source: after,
      });
      // the explore vhost's fancyindex_header / fancyindex_footer read these names; same bytes
      this.emitFile({ type: "asset", fileName: "header.html", source: before });
      this.emitFile({ type: "asset", fileName: "footer.html", source: after });
      // standalone pages for nginx: the shell with an empty listing. home.html is served for /
      // (no folder index there); 404.html is the error_page for every missing URL, and only it
      // carries shell/nf.html and the CD404 flag the boot script reads.
      // On both the hero title is the page heading (<h1 id=heroH1>) and the empty listing heading
      // becomes a <div>; folder pages keep <h1 id=path> as their one heading (src/core/seo.ts).
      const page = (html: string, t: string, head: string) =>
        html
          .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
          .replace(/(<meta property=og:title content=)"[^"]*"/, `$1"${t}"`)
          .replace("</head>", `${head}</head>`)
          .replace(
            /<div id=heroH1 ([^>]*>[\s\S]*?)<\/div><p id=heroP/,
            "<h1 id=heroH1 $1</h1><p id=heroP",
          )
          .replace(/<h1 (id="?path"?[^>]*)>$/, "<div $1>");
      const ORIGIN = "https://explore.communitydragon.org";
      const ld = JSON.stringify([
        {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "CommunityDragon",
          alternateName: ["CDragon", "Community Dragon"],
          url: `${ORIGIN}/`,
        },
        {
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "CommunityDragon",
          url: `${ORIGIN}/`,
          logo: ORIGIN + img.touch,
          sameAs: [
            "https://github.com/communitydragon",
            "https://discord.gg/rZQwuek",
            "https://www.patreon.com/communitydragon",
          ],
        },
      ]);
      const home = page(
        before,
        "CommunityDragon - League of Legends, TFT, VALORANT, 2XKO and LoR files",
        `<link rel=canonical href=${ORIGIN}/><meta property=og:url content=${ORIGIN}/><script type=application/ld+json>${ld}</script>`,
      );
      this.emitFile({
        type: "asset",
        fileName: "home.html",
        source: `${home}</div>${after}`,
      });
      const nfBefore = page(
        fill(beforeSrc, nf),
        "Not found - CommunityDragon",
        "",
      )
        .replace(
          /<meta name=robots content="[^"]*">/,
          "<meta name=robots content=noindex>",
        )
        .replace("<script>", "<script>window.CD404=1</script><script>");
      this.emitFile({
        type: "asset",
        fileName: "404.html",
        source: `${nfBefore}</div>${after}`,
      });
    },
  };
  // a stylesheet's game tokens (scripts/games.ts gameCss), before Vite's CSS plugin reads it
  const css: Plugin = {
    name: "cd-theme-css",
    enforce: "pre",
    transform(code, id) {
      if (!id.split("?")[0].endsWith(".css")) return null;
      const out = gameCss(code, gs);
      if (out === null) return null;
      watchManifests(this);
      return { code: out, map: null };
    },
  };
  return [main, css];
}
