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
    if (key)
      report(
        `${file} data-i`,
        key,
        decodeEntities(match[3].replace(placeholderElement, "{$3}").replace(/\s+/g, " ").trim()),
      );
  }
  for (const match of html.matchAll(/<\w+\b[^>]*>/g)) {
    const tag = match[0];
    const attributeValue = (name: string) =>
      new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`).exec(tag);
    const translatedAttributes = attributeValue("data-ia");
    if (translatedAttributes)
      for (const pair of (
        translatedAttributes[1] ??
        translatedAttributes[2] ??
        translatedAttributes[3]
      ).split(";")) {
        const [attributeName, key] = pair.split(":");
        const value = attributeValue(attributeName);
        if (value) report(`${file} data-ia`, key, decodeEntities(value[1] ?? value[2] ?? value[3]));
      }
    const id = attributeValue("id")?.slice(1).find(Boolean);
    // data-<game> is the game's copy, data-v<view> a tool view's (vbin, vcdn, vdocs)
    const isGame = (name: string) => `games.${name}` in english;
    const keyFor: ((name: string) => string) | null =
      id === "heroH1"
        ? (name: string) => (isGame(name) ? `games.${name}` : `tools.${name.slice(1)}`)
        : id === "heroP"
          ? (name: string) =>
              isGame(name) || name === "hub" ? `hero.${name}` : `views.${name.slice(1)}`
          : id === "nfacts" || id === "erracts"
            ? (name: string) => `${id === "nfacts" ? "nf" : "err"}.${name}`
            : null;
    if (keyFor)
      for (const dataAttribute of tag.matchAll(/\sdata-([\w-]+)=(?:"([^"]*)"|([^\s>]+))/g))
        if (!/^(i|ia)$/.test(dataAttribute[1]))
          report(
            `${file} #${id} data-${dataAttribute[1]}`,
            keyFor(dataAttribute[1]),
            decodeEntities(dataAttribute[2] ?? dataAttribute[3]),
          );
  }
}
