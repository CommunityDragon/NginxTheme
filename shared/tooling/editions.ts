// The two editions of every page. The global one is written at dist/<page>, the Chinese one (always
// zh-CN) at dist/cn/<page>, from the same sources. The Chinese one lives on communitydragon.cn; on any
// other host, such as a test server, every address of it is under /cn/:
//   %global%…%/global%   only in the global edition
//   %cn%…%/cn%           only in the Chinese one, written in Chinese
// The Chinese pages leave the build translated (translateMarkup), so a reader without JavaScript
// and a search engine get Chinese too, and with their links in the edition (linksUnder). nginx picks
// the folder by the address, and takes the /cn/ out of the links on communitydragon.cn (README.md,
// "Editions").

export type Edition = "global" | "cn";
/** the Chinese edition: its language, its base and its folder in dist/ */
export const CN = { lang: "zh-CN", base: "/cn", folder: "cn/" } as const;

/** An address and the edition it is in, as nginx sees them: "/cn/latest/" is "/latest/" in the
 *  Chinese edition. */
export function splitEdition(url: string): { edition: Edition; url: string } {
  const isChinese = /^\/cn(?=[/?]|$)/.test(url);
  return isChinese
    ? { edition: "cn", url: url.slice(CN.base.length).replace(/^(?!\/)/, "/") }
    : { edition: "global", url };
}

const BLOCK = /%(global|cn)%([\s\S]*?)%\/\1%/g;

/** `html` with only this edition's blocks. A block alone on its lines goes with them. */
export const onlyEdition = (html: string, edition: Edition) =>
  html
    .replace(/^[ \t]*(%\/?(?:global|cn)%)[ \t]*\n/gm, "$1")
    .replace(BLOCK, (_block, name: string, inner: string) => (name === edition ? inner : ""));

const ATTRIBUTES = `(?:[^>"']|"[^"]*"|'[^']*')*`;
const LINK = new RegExp(`(<a\\b${ATTRIBUTES}?\\shref=)("?)/(?!/)`, "g");

// a link to a site of ours that has a Chinese name, and to the blog, which is a folder of it there
const SITE_LINK = new RegExp(
  `(<a\\b${ATTRIBUTES}?\\shref="?)https://(www|explore|raw|static|cdn|blog)\\.communitydragon\\.org(?=[/"\\s>])`,
  "g",
);

/** every link to a page of this site under `base`, and to our other sites by their Chinese names */
export const linksUnder = (html: string, base: string) =>
  html
    .replace(LINK, `$1$2${base}/`)
    .replace(SITE_LINK, (_link, start: string, site: string) =>
      site === "blog"
        ? `${start}https://www.communitydragon.cn/blog`
        : `${start}https://${site}.communitydragon.cn`,
    );

const START_TAG = new RegExp(`<([a-z][\\w-]*)\\b${ATTRIBUTES}>`, "g");

/** an attribute's value in a start tag, quoted or not */
const attribute = (tag: string, name: string) =>
  new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>"']+))`)
    .exec(tag)
    ?.slice(1)
    .find((value) => value !== undefined);

const escapeText = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttribute = (text: string) => escapeText(text).replace(/"/g, "&quot;");

/** What boot/i18n.ts does in the page, done at build time: the text of every [data-i] and the
 *  attributes of every [data-ia] from `strings` (dotted keys). The attributes stay, so the page's
 *  script finds them translated already. A key without a string keeps its English. */
export function translateMarkup(html: string, strings: Record<string, string>): string {
  const tags = [...html.matchAll(START_TAG)].filter(([tag]) => /\sdata-ia?=/.test(tag));
  // last to first: an element inside another is translated before the one around it, and the
  // positions before it stay right
  let out = html;
  for (const match of tags.reverse()) {
    const [tag, name] = match;
    const start = match.index;
    const text = strings[attribute(tag, "data-i") ?? ""];
    if (text) {
      const from = start + tag.length;
      const to = endOfElement(out, from, name);
      out = out.slice(0, from) + sentence(text, out.slice(from, to)) + out.slice(to);
    }
    out = out.slice(0, start) + translateAttributes(tag, strings) + out.slice(start + tag.length);
  }
  return out;
}

/** the translation, its {name} parts replaced by the data-p=name elements the English one held */
const sentence = (text: string, inner: string) =>
  text
    .split(/\{(\w+)\}/)
    .map((part, i) => (i % 2 ? partElement(inner, part) : escapeText(part).replace(/\n/g, "<br>")))
    .join("");

/** the element marked data-p=name, whole */
function partElement(inner: string, name: string): string {
  for (const match of inner.matchAll(START_TAG)) {
    if (attribute(match[0], "data-p") === name) {
      const end = endOfElement(inner, match.index + match[0].length, match[1]);
      return `${inner.slice(match.index, end)}</${match[1]}>`;
    }
  }
  return "";
}

/** where the element opened before `from` ends: the index of its end tag */
function endOfElement(html: string, from: number, name: string): number {
  const tags = new RegExp(`<(/?)${name}\\b${ATTRIBUTES}>`, "g");
  tags.lastIndex = from;
  let depth = 1;
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[1] ? -1 : 1;
    if (depth === 0) {
      return match.index;
    }
  }
  throw new Error(`<${name}> with data-i is never closed: ${html.slice(from - 60, from + 60)}`);
}

/** data-ia="attribute:key;…": each attribute set to its key's translation */
function translateAttributes(tag: string, strings: Record<string, string>): string {
  let out = tag;
  for (const pair of (attribute(tag, "data-ia") ?? "").split(";")) {
    const [name, key] = pair.split(":");
    const text = key && strings[key];
    if (!text) {
      continue;
    }
    const written = `${name}="${escapeAttribute(text)}"`;
    const present = new RegExp(`(\\s)${name}=(?:"[^"]*"|'[^']*'|[^\\s>"']+)`);
    out = present.test(out)
      ? out.replace(present, (_value, space: string) => space + written)
      : out.replace(/^<[\w-]+/, (open) => `${open} ${written}`);
  }
  return out;
}
