// Vite plugin that turns the bundle into the two files nginx concatenates around its
// fancyindex output (dist/nginx-before.html, dist/nginx-after.html) plus hashed assets
// under dist/v5/. Everything here runs at build time only.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { minify } from "terser";
import { type Plugin, transformWithEsbuild } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(root, "src");
const IMG_DIR = join(SRC, "assets/img");
const LOCALES = join(SRC, "i18n/locales");
const BASE = "/.theme/";
/** namespaces from the old React app that v5 no longer renders */
const DEAD =
  /^(binViewer|tabs|common|errors|fileExplorer\.(processing|searching)|breadcrumbs|accessibility|settings\.(visual|description))\b/;
/** namespaces the game-data view islands load themselves (champion/kit.tsx words()), so they stay
 *  out of the blocking dictionaries and the shared English chunk */
const LAZY = /^(champion|runes|emblem|tftplan)\./;
export const EN_ID = "virtual:cd-en";

type Dict = Record<string, string>;
const flat = (o: Record<string, unknown>, p = "", out: Dict = {}): Dict => {
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === "object")
      flat(v as Record<string, unknown>, `${p}${k}.`, out);
    else if (!DEAD.test(p + k) && !LAZY.test(p + k)) out[p + k] = String(v);
  }
  return out;
};
export const readLocale = (lang: string): Dict =>
  flat(JSON.parse(readFileSync(join(LOCALES, `${lang}.json`), "utf8")));
const noExport = (js: string) => js.replace(/export\s*\{\s*\};?/g, "").trim();
const hash6 = (s: string | Buffer) =>
  createHash("sha256").update(s).digest("hex").slice(0, 6);

/** whitespace between tags that spans a newline is dropped; same-line spaces are kept */
const squash = (html: string) =>
  html
    .replace(/<!--(?!\[)[\s\S]*?-->/g, "")
    .replace(/>\s*\n\s*</g, "><")
    .replace(/\n\s*/g, " ")
    .trim();

export default function theme(): Plugin {
  let watch = false;
  return {
    name: "cd-theme",
    config: (_c, env) => {
      watch = env.mode === "development";
    },
    resolveId: (id) => (id === EN_ID ? `\0${EN_ID}` : null),
    load(id) {
      if (id !== `\0${EN_ID}`) return null;
      this.addWatchFile(join(LOCALES, "en.json"));
      // palette.* is the search palette's: it carries its English inline (src/search/index.ts)
      const en = Object.fromEntries(
        Object.entries(readLocale("en")).filter(
          ([k]) => !k.startsWith("palette."),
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

      // 1. images: v5/<name>.<hash>.<ext>
      const img: Record<string, string> = {};
      for (const f of readdirSync(IMG_DIR)) {
        const buf = readFileSync(join(IMG_DIR, f));
        const name = basename(f, extname(f));
        const fileName = `v5/${name}.${hash6(buf)}${extname(f)}`;
        this.emitFile({ type: "asset", fileName, source: buf });
        img[name] = BASE + fileName;
      }

      // 2. one blocking dictionary script per non-English locale
      const en = readLocale("en");
      const tr = await transformWithEsbuild(
        readFileSync(join(SRC, "boot/i18n.ts"), "utf8"),
        "i18n.ts",
        { minify: true, target: "es2019" },
      );
      const i18n: Record<string, string> = {};
      // A namespace named after an island (src/islands/<name>/) holds strings only that lazy island
      // renders: they go into a second, lazy file (CD.X) that core/islands.ts merges into CD.L
      // before mounting, so the blocking dictionary stays small as islands add strings. Keys the
      // shell or boot script reference (data-i, data-ia, "key") stay blocking.
      // "palette" (the search chunk, src/search) is lazy the same way; core merges CD.X before mounting it
      const isl = new Set([...readdirSync(join(SRC, "islands")), "palette"]);
      const shell = files
        .map((f) => readFileSync(join(SRC, f), "utf8"))
        .join("\n");
      const lazy = (k: string) =>
        isl.has(k.split(".")[0]) &&
        !new RegExp(`[=:"']${k.replace(/\./g, "\\.")}(?![\\w.])`).test(shell);
      for (const f of readdirSync(LOCALES).sort()) {
        const lang = basename(f, ".json");
        if (lang === "en") continue;
        const d = readLocale(lang);
        // keep only keys English has, so dead or misspelt keys never ship
        const L: Dict = {};
        const X: Dict = {};
        for (const k of Object.keys(en))
          if (d[k] && d[k] !== en[k]) (lazy(k) ? X : L)[k] = d[k];
        const xcode = `export default ${JSON.stringify(X)};\n`;
        const xName = `v5/i18n/${lang}.x.${hash6(xcode)}.js`;
        this.emitFile({ type: "asset", fileName: xName, source: xcode });
        const code = `(function(L){${noExport(tr.code)}})(${JSON.stringify(L)});CD.X=${JSON.stringify(BASE + xName)};\n`;
        const fileName = `v5/i18n/${lang}.${hash6(code)}.js`;
        this.emitFile({ type: "asset", fileName, source: code });
        i18n[lang] = hash6(code); // boot builds the URL: /.theme/v5/i18n/<lang>.<hash>.js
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
      const want = ["hero", "art-tft", "art-val", "art-2xko", "art-lor"];
      const bootImg = Object.fromEntries(want.map((k) => [k, img[k]]));
      const boot = await transformWithEsbuild(
        readFileSync(join(SRC, "boot/boot.ts"), "utf8"),
        "boot.ts",
        {
          minify: true,
          target: "es2019",
          define: {
            __I18N__: JSON.stringify(i18n),
            __IMG__: JSON.stringify(bootImg),
            __DEV__: String(watch),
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
        squash(html)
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
        "CommunityDragon - League of Legends, TFT and VALORANT files",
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
}
