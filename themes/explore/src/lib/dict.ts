// An extension's own strings (its i18n/<tag>.json): ext.t (core/ext/runtime.ts loads them).

/** strings by their dotted key */
export type Dict = Record<string, string>;

/** t(key, values, count): `count` picks the plural form (and fills {n}) when it is not values.n
 *  (e.g. "{n} of {total}") */
export type Translate = (
  key: string,
  values?: Record<string, string | number>,
  count?: number,
) => string;

type NestedStrings = { [key: string]: string | NestedStrings };
type Values = Record<string, string | number>;

/** the extension's own strings: English is bundled, other locales load before the first render.
 *  A count string is a plural object ({ "one": "{n} object", "other": "{n} objects" }, with the
 *  Intl.PluralRules categories of each language), picked by `count` or else by `values.n`, then
 *  .other, then English; its numbers are formatted in the UI language. A key in neither comes back
 *  as it is. */
export async function loadStrings(
  english: NestedStrings,
  localeLoaders: Record<string, () => Promise<unknown>> = {},
): Promise<Translate> {
  const CD = window.CD;
  const localStrings = flatten(await loadLocale(localeLoaders[`./i18n/${CD.lang}.json`]));
  const englishStrings = flatten(english);
  const pluralRules = new Intl.PluralRules(CD.lang);

  function pluralTemplate(key: string, quantity: number) {
    return (
      localStrings[`${key}.${pluralRules.select(quantity)}`] ||
      localStrings[`${key}.other`] ||
      englishStrings[`${key}.${englishPlural(quantity)}`] ||
      englishStrings[`${key}.other`]
    );
  }

  return (key, values, count) => {
    const isPlural =
      (values !== undefined || count !== undefined) && `${key}.other` in englishStrings;
    if (isPlural) {
      const template = pluralTemplate(key, count ?? Number(values?.n));
      const filled = count === undefined ? values : { n: count, ...values };
      return CD.format(template, formatNumbers(filled || {}));
    }
    const text = localStrings[key] || englishStrings[key] || key;
    return values ? CD.format(text, values) : text;
  };
}

/** a view's own texts, and for a key that it lacks those of a dictionary it shares with others */
export const withShared =
  (own: Translate, shared: Translate): Translate =>
  (key, values, count) => {
    const text = own(key, values, count);
    return text === key ? shared(key, values, count) : text;
  };

async function loadLocale(load: (() => Promise<unknown>) | undefined): Promise<NestedStrings> {
  if (!load) {
    return {};
  }
  return (await load().catch(() => ({}))) as NestedStrings;
}

function englishPlural(quantity: number) {
  return quantity === 1 ? "one" : "other";
}

/** the values with each number written in the UI language */
function formatNumbers(values: Values) {
  const formatted: Values = {};
  for (const name in values) {
    const value = values[name];
    formatted[name] = typeof value === "number" ? value.toLocaleString(window.CD.lang) : value;
  }
  return formatted;
}

function flatten(tree: NestedStrings, prefix = "", target: Dict = {}): Dict {
  for (const key in tree) {
    const value = tree[key];
    if (typeof value === "object") {
      flatten(value, `${prefix}${key}.`, target);
    } else {
      target[prefix + key] = value;
    }
  }
  return target;
}
