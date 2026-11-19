// Size report + budget for dist/. Run by `npm run build` (fails the build when over budget).
// Critical path = what every listing page needs before it is complete and interactive:
//   nginx-before.html (incl. inline boot + sprite) + nginx-after.html + the CSS + the core module.
// Non-English visitors also block on one dictionary (v5/i18n/<lang>.*.js), reported separately.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const dist = fileURLToPath(new URL("../dist", import.meta.url));
// brotli bytes; keep a little headroom, raise deliberately
const BUDGET = {
  critical: 20_900, // 20_000 until the per-game roots moved routing into boot; 20_500 until the head got its link-preview and search tags
  core: 4_500,
  css: 9_000,
  i18n: 3_000,
  chunk: 30_000,
};

const walk = (d) =>
  readdirSync(d).flatMap((f) =>
    statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)],
  );
const files = walk(dist).filter((f) => /\.(html|js|css)$/.test(f));
const sz = (f) => {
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
const sum = (xs, k) => xs.reduce((n, x) => n + x[k], 0);
const kb = (n) => `${(n / 1024).toFixed(1)} KB`.padStart(9);

console.log(`\n${"file".padEnd(44)}      raw     gzip   brotli`);
for (const x of all)
  console.log(
    `${(crit.includes(x) ? "* " : "  ") + x.f.padEnd(42)}${kb(x.raw)}${kb(x.gz)}${kb(x.br)}`,
  );
console.log(
  `${"* critical path".padEnd(44)}${kb(sum(crit, "raw"))}${kb(sum(crit, "gz"))}${kb(sum(crit, "br"))}\n`,
);

const fail = [];
const check = (what, n, max) =>
  n > max && fail.push(`${what}: ${n} B brotli > budget ${max} B`);
check("critical path", sum(crit, "br"), BUDGET.critical);
check("core js", crit.find((x) => x.f === coreF)?.br ?? 0, BUDGET.core);
check("css", crit.find((x) => x.f === cssF)?.br ?? 0, BUDGET.css);
for (const x of all) {
  if (x.f.startsWith("v5/i18n/")) check(x.f, x.br, BUDGET.i18n);
  else if (x.f.endsWith(".js") && x.f !== coreF) check(x.f, x.br, BUDGET.chunk);
}
if (fail.length) {
  console.error(`size budget exceeded:\n  ${fail.join("\n  ")}`);
  process.exit(1);
}
console.log("size budget ok");
