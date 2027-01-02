// i18n-check.ts's shell checks (an .html file, its game lists expanded): a data-i element's text,
// data-ia attribute values and the hero's data-* copies against en.json.
import { decodeEntities } from "./source-text.ts";

/** `report`: called with the text `got` that `key` has at `where` when it is not en.json's */
export function scanShell(
  html: string,
  file: string,
  english: Record<string, string>,
  report: (where: string, key: string, got: string) => void,
) {
  // shell: <el data-i=key>English</el> (text-only elements), data-ia attributes, hero copies
  // and a sentence around an element, <p data-i=k>… <a data-p=link …>…</a> …</p>, whose
  // en.json string has {link} where the element goes (boot/i18n.ts translateElement())
  const placeholderElement = /<(\w+)\b[^>]*\bdata-p=("?)(\w+)\2[^>]*>[^<]*<\/\1>/g;
  for (const match of html.matchAll(
    /<(\w+)\b([^>]*)>((?:[^<]*<(\w+)\b[^>]*\bdata-p=[^>]*>[^<]*<\/\4>)*[^<]*)<\/\1>/g,
  )) {
    const key = /\bdata-i=("?)([\w.-]+)\1/.exec(match[2])?.[2];
    if (key) {
      report(
        `${file} data-i`,
        key,
        decodeEntities(match[3].replace(placeholderElement, "{$3}").replace(/\s+/g, " ").trim()),
      );
    }
  }
  for (const match of html.matchAll(/<\w+\b[^>]*>/g)) {
    const tag = match[0];
    const attributeValue = (name: string) =>
      new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`).exec(tag);
    const translatedAttributes = attributeValue("data-ia");
    if (translatedAttributes) {
      for (const pair of (
        translatedAttributes[1] ??
        translatedAttributes[2] ??
        translatedAttributes[3]
      ).split(";")) {
        const [attributeName, key] = pair.split(":");
        const value = attributeValue(attributeName);
        if (value) {
          report(`${file} data-ia`, key, decodeEntities(value[1] ?? value[2] ?? value[3]));
        }
      }
    }
    const id = attributeValue("id")?.slice(1).find(Boolean);
    // data-<game> is the game's copy, data-v<view> the name of a page in the sheet (vbin, vmodels_val)
    const keyFor = dataKeyFor(id);
    if (keyFor) {
      for (const dataAttribute of tag.matchAll(/\sdata-([\w-]+)=(?:"([^"]*)"|([^\s>]+))/g)) {
        if (!/^(i|ia)$/.test(dataAttribute[1])) {
          report(
            `${file} #${id} data-${dataAttribute[1]}`,
            keyFor(dataAttribute[1]),
            decodeEntities(dataAttribute[2] ?? dataAttribute[3]),
          );
        }
      }
    }
  }
}

/** the i18n key of a data-<name> attribute on the element with this id; null when its data
 *  attributes carry no copy */
function dataKeyFor(id: string | undefined): ((name: string) => string) | null {
  if (id === "heroH1") {
    return (name) => `games.${name}`;
  }
  if (id === "heroP") {
    return (name) => `hero.${name}`;
  }
  if (id === "tearName") {
    return (name) => `tools.${name.slice(1)}`;
  }
  if (id === "nfacts" || id === "erracts") {
    const prefix = id === "nfacts" ? "nf" : "err";
    return (name) => `${prefix}.${name}`;
  }
  return null;
}
