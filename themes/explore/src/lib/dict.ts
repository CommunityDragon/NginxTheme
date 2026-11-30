// An extension's own strings (its i18n/<tag>.json), for the extensions with a lot of text.

/** strings by their dotted key */
export type Dict = Record<string, string>;
/** t(key, values, count): `count` picks the plural form when it is not values.n
 *  (e.g. "{n} of {total}") */
export type Translate = (
  key: string,
  values?: Record<string, string | number>,
  count?: number,
) => string;

type NestedStrings = { [key: string]: string | NestedStrings };
const flatten = (tree: NestedStrings, prefix = "", target: Dict = {}): Dict => {
  for (const key in tree) {
    const value = tree[key];
    if (typeof value === "object") flatten(value, `${prefix}${key}.`, target);
    else target[prefix + key] = value;
  }
  return target;
};

/** the extension's own strings: English is bundled, other locales load before the first render.
 *  A count string is a plural object ({ "one": "{n} object", "other": "{n} objects" }, with the
 *  Intl.PluralRules categories of each language), picked by `count` or else by `values.n`, then
 *  .other, then English; its numbers are formatted in the UI language. */
export async function loadStrings(
  english: NestedStrings,
  localeLoaders: Record<string, () => Promise<unknown>>,
): Promise<Translate> {
  const CD = window.CD;
  const loadLocale = localeLoaders[`./i18n/${CD.lang}.json`];
  const localStrings = flatten(
    loadLocale ? ((await loadLocale().catch(() => ({}))) as NestedStrings) : {},
  );
  const englishStrings = flatten(english);
  const pluralRules = new Intl.PluralRules(CD.lang);
  return (key, values, count) => {
    if (values && `${key}.other` in englishStrings) {
      const quantity = count ?? Number(values.n);
      const template =
        localStrings[`${key}.${pluralRules.select(quantity)}`] ||
        localStrings[`${key}.other`] ||
        englishStrings[`${key}.${quantity === 1 ? "one" : "other"}`] ||
        englishStrings[`${key}.other`];
      const formatted: Record<string, string | number> = {};
      for (const name in values)
        formatted[name] =
          typeof values[name] === "number" ? values[name].toLocaleString(CD.lang) : values[name];
      return CD.format(template, formatted);
    }
    const text = localStrings[key] || englishStrings[key] || key;
    return values ? CD.format(text, values) : text;
  };
}
