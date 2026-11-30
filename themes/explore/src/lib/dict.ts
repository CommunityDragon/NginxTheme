// An extension's own strings (its i18n/<tag>.json), for the extensions with a lot of text.

export type Dict = Record<string, string>;
/** t(key, vars, count): `count` picks the plural form when it is not vars.n (e.g. "{n} of {total}") */
export type Tr = (k: string, v?: Record<string, string | number>, c?: number) => string;

type Src = { [k: string]: string | Src };
const flat = (o: Src, p = "", d: Dict = {}): Dict => {
  for (const k in o) {
    const v = o[k];
    if (typeof v === "object") flat(v, `${p}${k}.`, d);
    else d[p + k] = v;
  }
  return d;
};

/** the extension's own strings: English is bundled, other locales load before the first render.
 *  A count string is a plural object ({ "one": "{n} object", "other": "{n} objects" }, with the
 *  Intl.PluralRules categories of each language), picked by `c` or else by `v.n`, then .other,
 *  then English; its numbers are formatted in the UI language. */
export async function dict(en: Src, lazy: Record<string, () => Promise<unknown>>): Promise<Tr> {
  const CD = window.CD;
  const l = lazy[`./i18n/${CD.lang}.json`];
  const L = flat(l ? ((await l().catch(() => ({}))) as Src) : {});
  const E = flat(en);
  const pr = new Intl.PluralRules(CD.lang);
  return (k, v, c) => {
    if (v && `${k}.other` in E) {
      const n = c ?? Number(v.n);
      const s =
        L[`${k}.${pr.select(n)}`] ||
        L[`${k}.other`] ||
        E[`${k}.${n === 1 ? "one" : "other"}`] ||
        E[`${k}.other`];
      const w: Record<string, string | number> = {};
      for (const x in v) w[x] = typeof v[x] === "number" ? v[x].toLocaleString(CD.lang) : v[x];
      return CD.format(s, w);
    }
    const s = L[k] || E[k] || k;
    return v ? CD.format(s, v) : s;
  };
}
