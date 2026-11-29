// Size report + budget for dist/. Run by `npm run build` (fails the build when over budget).
// Critical path = what every listing page needs before it is complete and interactive:
//   nginx-before.html (incl. inline boot + sprite) + nginx-after.html + the CSS + the core module.
// Non-English visitors also block on one dictionary (v5/i18n/<lang>.<hash>.js), reported separately,
// plus <lang>.n.<hash>.js (notice and 404 strings) on the pages that show those; its lazy half
// (<lang>.x.<hash>.js, merged before an extension activates) has a budget of its own.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const dist = fileURLToPath(new URL("../dist", import.meta.url));
// brotli bytes; keep a little headroom, raise deliberately
const BUDGET = {
  // 2026-11 round 4 raised critical/core/css (were 20_900 / 4_500 / 9_000): search inside the phone menu,
  // the iOS 26 edge-to-edge nav and strip, the LoR game root, plural-aware i18n, and the raw/explore nav parity
  critical: 26_000, // 20_000 until the per-game roots moved routing into boot; 20_500 until the head got its link-preview and search tags
  core: 5_200,
  css: 10_200,
  i18n: 3_000, // blocking dictionary, every language (scripts that need more bytes per word too)
  i18nNotice: 1_000, // the notice / 404 strings, blocking only where they show
  i18nLazy: 8_000,
  chunk: 30_000,
};

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) =>
    statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)],
  );
const files = walk(dist).filter((f) => /\.(html|js|css)$/.test(f));
type Row = { f: string; raw: number; gz: number; br: number };
const sz = (f: string): Row => {
  const b = readFileSync(f);
  return {
    f: relative(dist, f),
    raw: b.length,
    gz: gzipSync(b, { level: 9 }).length,
    br: brotliCompressSync(b, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
    }).length,
  };
};
const all = files.map(sz).sort((a, b) => a.f.localeCompare(b.f));
const html = readFileSync(join(dist, "nginx-before.html"), "utf8");
const coreF = /src=["']?\/\.theme\/(v5\/core\.[\w-]+\.js)/.exec(html)?.[1];
const cssF = /href=["']?\/\.theme\/(v5\/[\w.-]+\.css)/.exec(html)?.[1];
const crit = all.filter((x) =>
  ["nginx-before.html", "nginx-after.html", coreF, cssF].includes(x.f),
);
const sum = (xs: Row[], k: "raw" | "gz" | "br") =>
  xs.reduce((n, x) => n + x[k], 0);
const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`.padStart(9);

console.log(`\n${"file".padEnd(44)}      raw     gzip   brotli`);
for (const x of all)
  console.log(
    `${(crit.includes(x) ? "* " : "  ") + x.f.padEnd(42)}${kb(x.raw)}${kb(x.gz)}${kb(x.br)}`,
  );
console.log(
  `${"* critical path".padEnd(44)}${kb(sum(crit, "raw"))}${kb(sum(crit, "gz"))}${kb(sum(crit, "br"))}\n`,
);

const fail: string[] = [];
const check = (what: string, n: number, max: number) =>
  n > max && fail.push(`${what}: ${n} B brotli > budget ${max} B`);
check("critical path", sum(crit, "br"), BUDGET.critical);
check("core js", crit.find((x) => x.f === coreF)?.br ?? 0, BUDGET.core);
check("css", crit.find((x) => x.f === cssF)?.br ?? 0, BUDGET.css);
for (const x of all) {
  if (x.f.startsWith("v5/i18n/"))
    check(
      x.f,
      x.br,
      /\.x\.\w+\.js$/.test(x.f)
        ? BUDGET.i18nLazy
        : /\.n\.\w+\.js$/.test(x.f)
          ? BUDGET.i18nNotice
          : BUDGET.i18n,
    );
  else if (x.f.endsWith(".js") && x.f !== coreF) check(x.f, x.br, BUDGET.chunk);
}
// blocking dictionaries per language, largest first, so the language nearest the budget shows
const nOf = (l: string) =>
  all.find((x) => new RegExp(`^v5/i18n/${l}\\.n\\.\\w+\\.js$`).test(x.f))?.br ??
  0;
const dicts = all
  .filter((x) => /^v5\/i18n\/[\w-]+\.\w+\.js$/.test(x.f))
  .map((x): [string, number] => [x.f.split("/")[2].split(".")[0], x.br])
  .sort((a, b) => b[1] - a[1]);
if (dicts.length)
  console.log(
    `blocking i18n (brotli B, budget ${BUDGET.i18n}; + notice/404 file, budget ${BUDGET.i18nNotice}): ${dicts.map(([l, n]) => `${l} ${n} + ${nOf(l)}`).join(", ")}`,
  );
if (fail.length) {
  console.error(`size budget exceeded:\n  ${fail.join("\n  ")}`);
  process.exit(1);
}
console.log("size budget ok");
