// i18n-check.ts's dictionary half: a locale's dictionary, flattened, against English.
import { readFileSync } from "node:fs";

const CAT = ["zero", "one", "two", "few", "many", "other"];

export type Dict = { d: Record<string, string>; pl: Set<string> };
export type Report = {
  missing: string[];
  extra: string[];
  placeholder: string[];
  plural: string[];
};

export const read = (f: string): Record<string, unknown> => JSON.parse(readFileSync(f, "utf8"));
const isPlural = (v: unknown) =>
  v && typeof v === "object" && "other" in v && Object.keys(v).every((k) => CAT.includes(k));
/** flatten to dotted keys; plural objects become k.one / k.other / …, their bases go into pl */
export const flat = (
  o: Record<string, unknown>,
  p = "",
  out: Record<string, string> = {},
  pl = new Set<string>(),
): Dict => {
  for (const [k, v] of Object.entries(o)) {
    if (isPlural(v)) pl.add(p + k);
    if (v && typeof v === "object") flat(v as Record<string, unknown>, `${p + k}.`, out, pl);
    else out[p + k] = String(v ?? "");
  }
  return { d: out, pl };
};
const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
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
export function compare(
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
    return i > 0 && CAT.includes(k.slice(i + 1)) && enPl.has(k.slice(0, i)) ? k.slice(0, i) : null;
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
