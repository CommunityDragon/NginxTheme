// i18n-check.ts's source half: inline English that differs from en.json (drift), keys en.json lacks
// (unknown) and keys nothing references (unused).
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expand, type G } from "../extensions/games.ts";
import type { Dict } from "./compare-locales.ts";
import { scanShell } from "./scan-shell.ts";
import { callArgs, str, unq, walk } from "./source-text.ts";

/** the main dictionary's keys over `files`. `ids`: the extensions; `cmds`: their command ids, which
 *  look like keys but are not */
export function scanSource(
  root: string,
  files: string[],
  gs: G[],
  enMain: Dict,
  ids: string[],
  cmds: Set<string>,
) {
  const en = enMain.d;
  const drift: string[] = [];
  const unknown = new Set<string>();
  const used = new Set<string>();
  const prefixes = new Set<string>();
  // `${id}.loadFail` (core/ext/host.ts): <extension id>.loadFail is used for every extension
  const suffixes = new Set<string>();
  // quoted strings (also inside templates) and template literals, each on their own
  const lits = [/"((?:\\.|[^"\\\n])*)"/g, /'((?:\\.|[^'\\\n])*)'/g];
  const tpl = /`((?:\\.|[^`\\])*)`/g;
  const wantText = (where: string, k: string, got: string) => {
    if (!(k in en)) unknown.add(`${k} (${where})`);
    else if (got !== en[k])
      drift.push(`${where}: ${k} = ${JSON.stringify(got)}, en.json ${JSON.stringify(en[k])}`);
  };
  for (const f of files) {
    // the shell as the build writes it: its game lists expanded
    const s = f.endsWith(".html") ? expand(readFileSync(f, "utf8"), gs) : readFileSync(f, "utf8");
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
        for (const w of arr[2].matchAll(/["'](\w+)["']/g)) used.add(arr[1] + w[1]);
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
      if (m[1] in en && !/^[\w-]+(\.[\w-]+)+$/.test(m[3])) wantText(`${rel} map`, m[1], unq(m[3]));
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
    if (f.endsWith(".html")) scanShell(s, rel, en, wantText);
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
    const b = enMain.pl.has(k.replace(/\.\w+$/, "")) ? k.replace(/\.\w+$/, "") : k;
    if (used.has(b) || used.has(k)) return false;
    const x = b.slice(0, b.indexOf("."));
    if (ids.includes(x) && suffixes.has(b.slice(x.length))) return false;
    for (const p of pre) if (b.startsWith(p)) return false;
    // a literal that names a group: "navbar.projectsMenu.universe" + ".title" in a template
    for (let i = b.lastIndexOf("."); i > 0; i = b.lastIndexOf(".", i - 1))
      if (used.has(b.slice(0, i)) && b.slice(0, i).includes(".")) return false;
    return true;
  });
  return { drift, unknown, unused };
}

/** an extension's own dictionary: its keys are plain words, used as literals inside its folder */
export function unusedInExtension(name: string, dir: string, e: Dict) {
  const unused: string[] = [];
  const src = walk(join(dir, ".."))
    .map((f) => readFileSync(f, "utf8"))
    .join("\n");
  // template prefixes (`p_${k}`), object keys (square: [...]) and `${k}D` description pairs count
  const tp = [...src.matchAll(/[`{]\s*(\w+)\$\{|[^\w$](\w+)\$\{/g)].map((m) => m[1] || m[2]);
  const has = (b: string) =>
    new RegExp(`["'\`]${b.replace(/\./g, "\\.")}["'\`]|[{,\\s]${b}\\s*:`).test(src) ||
    tp.some((p) => b.startsWith(p));
  for (const k of Object.keys(e.d)) {
    const b = e.pl.has(k.replace(/\.\w+$/, "")) ? k.replace(/\.\w+$/, "") : k;
    if (!has(b) && !(b.endsWith("D") && has(b.slice(0, -1)))) unused.push(`${name}:${k}`);
  }
  return unused;
}
