// i18n-check.ts's dictionary half: a locale's dictionary, flattened, against English.
import { readFileSync } from "node:fs";

const PLURAL_CATEGORIES = ["zero", "one", "two", "few", "many", "other"];

/** a dictionary flattened to dotted keys, and the keys of its plural objects */
export type FlatDictionary = { strings: Record<string, string>; pluralBases: Set<string> };
/** a locale's problems against English: the keys, by kind (i18n-check.ts's header) */
export type Report = {
  missing: string[];
  extra: string[];
  placeholder: string[];
  plural: string[];
};

/** a JSON file, parsed */
export const readJson = (file: string): Record<string, unknown> =>
  JSON.parse(readFileSync(file, "utf8"));
const isPlural = (value: unknown) =>
  value &&
  typeof value === "object" &&
  "other" in value &&
  Object.keys(value).every((key) => PLURAL_CATEGORIES.includes(key));
/** flatten to dotted keys; a plural object becomes <key>.one / <key>.other / …, and its key goes
 *  into pluralBases */
export const flatten = (
  object: Record<string, unknown>,
  prefix = "",
  out: Record<string, string> = {},
  pluralBases = new Set<string>(),
): FlatDictionary => {
  for (const [key, value] of Object.entries(object)) {
    if (isPlural(value)) {
      pluralBases.add(prefix + key);
    }
    if (value && typeof value === "object") {
      flatten(value as Record<string, unknown>, `${prefix + key}.`, out, pluralBases);
    } else {
      out[prefix + key] = String(value ?? "");
    }
  }
  return { strings: out, pluralBases };
};
const placeholders = (text: string) =>
  [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
const same = (first: string[], second: string[]) =>
  first.length === second.length && first.every((item, i) => item === second[i]);
const pluralCategories = (tag: string): string[] => {
  try {
    return new Intl.PluralRules(tag).resolvedOptions().pluralCategories;
  } catch {
    return ["one", "other"];
  }
};
/** does `category` hold exactly one number in this language? English "one" is just 1, but French
 *  "one" is 0, 1 and 1.5, Russian "one" 1, 21, 101…, Latvian "zero" 0 and 10–20: those need {n} */
const oneNumberCache = new Map<string, boolean>();
const coversOneNumber = (tag: string, category: string) => {
  const cacheKey = `${tag}:${category}`;
  if (!oneNumberCache.has(cacheKey)) {
    let hits = 0;
    try {
      const rules = new Intl.PluralRules(tag);
      for (const sample of [
        ...Array.from({ length: 1001 }, (_, i) => i),
        ...[0.1, 0.5, 1.1, 1.5, 2.5, 21.5, 1e5, 1e6, 1e7],
      ]) {
        if (rules.select(sample) === category && ++hits > 1) {
          break;
        }
      }
    } catch {}
    oneNumberCache.set(cacheKey, hits === 1);
  }
  return oneNumberCache.get(cacheKey) === true;
};

/** compare one locale dictionary with English */
export function compare(
  tag: string,
  english: Record<string, string>,
  englishPlurals: Set<string>,
  locale: FlatDictionary,
): Report {
  const report: Report = { missing: [], extra: [], placeholder: [], plural: [] };
  const { strings, pluralBases } = locale;
  const needed = pluralCategories(tag);
  const pluralBase = (key: string) => {
    const dot = key.lastIndexOf(".");
    return dot > 0 &&
      PLURAL_CATEGORIES.includes(key.slice(dot + 1)) &&
      englishPlurals.has(key.slice(0, dot))
      ? key.slice(0, dot)
      : null;
  };
  for (const key of Object.keys(english)) {
    if (pluralBase(key)) {
      continue; // plural forms are checked per base below
    }
    if (!strings[key]) {
      report.missing.push(key);
    } else if (!same(placeholders(strings[key]), placeholders(english[key]))) {
      report.placeholder.push(
        `${key}: {${placeholders(strings[key])}} vs English {${placeholders(english[key])}}`,
      );
    }
  }
  for (const base of englishPlurals) {
    if (!pluralBases.has(base)) {
      report.missing.push(base);
      continue;
    }
    const wanted = placeholders(english[`${base}.other`]);
    for (const category of needed) {
      if (!strings[`${base}.${category}`]) {
        report.plural.push(`${base}.${category}`);
      }
    }
    for (const category of PLURAL_CATEGORIES) {
      const text = strings[`${base}.${category}`];
      if (!text) {
        continue;
      }
      if (!needed.includes(category)) {
        report.extra.push(`${base}.${category} (${tag} has no "${category}")`);
      }
      // only a form for exactly one number (German "one" is 1) may spell it out and leave {n} out
      const got = placeholders(text);
      const ok =
        same(got, wanted) ||
        (coversOneNumber(tag, category) &&
          same(
            got,
            wanted.filter((name) => name !== "n"),
          ));
      if (!ok) {
        report.placeholder.push(`${base}.${category}: {${got}} vs English {${wanted}}`);
      }
    }
  }
  for (const key of Object.keys(strings)) {
    if (!(key in english) && !pluralBase(key)) {
      report.extra.push(key);
    }
  }
  return report;
}
