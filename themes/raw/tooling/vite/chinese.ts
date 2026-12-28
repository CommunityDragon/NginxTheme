// The Chinese edition of a page (/cn/, shared/tooling/editions.ts): the same markup with its texts
// swapped for the ones in src/i18n/zh-CN.json, its links under /cn/ and the words its scripts look
// up with t() (src/scripts/shared/edition.ts) in a script of its own, so the global pages carry
// none of it.
//
// zh-CN.json maps each English text, as it is written in the page or the script, to the Chinese one.
// A name that stays as it is maps to itself. The games' names come from shared/games/<id>/i18n/. A
// text without a translation stays English and is reported (missingWords); a sentence with markup in
// it is easier written twice in the page, in %global%…%/global% and %cn%…%/cn%.
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { CN, linksUnder } from "../../../../shared/tooling/editions.ts";
import { GAMES } from "../../../../shared/tooling/games.ts";
import { outsideCode } from "./html.ts";

/** English text -> Chinese text */
export type Words = ReadonlyMap<string, string>;

/** the list, relative to Vite's root */
export const WORDS_FILE = "src/i18n/zh-CN.json";
/** the scripts whose texts it also holds */
const SCRIPTS = "src/scripts";
/** the other sites that have a Chinese edition at the same address under /cn/ */
const OWN_SITES = /(<a\b[^>]*?\shref=")(https:\/\/explore\.communitydragon\.org)\//g;

const TEXT = />([^<]+)</g;
const TEXT_ATTRIBUTE = /(\s(?:title|placeholder|aria-label|alt|content)=")([^"]+)"/g;
/** every comment but the listing marker, which the page is cut at (shared/tooling/pages.ts) */
const COMMENT = /<!--(?! listing -->)[\s\S]*?-->/g;
/** something to translate: a word of two letters or more, in a text that isn't Chinese already */
const HAS_WORD = /^[^\u4e00-\u9fff]*[a-z]{2}[^\u4e00-\u9fff]*$/i;

const readJson = (file: string) => JSON.parse(readFileSync(file, "utf8"));
/** a text as zh-CN.json writes it: on one line, with plain spaces */
const asKey = (text: string) =>
  text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** Reads zh-CN.json and the games' names. */
export function readWords(root: string): Words {
  const words = new Map<string, string>(Object.entries(readJson(resolve(root, WORDS_FILE))));
  for (const id of readdirSync(GAMES)) {
    if (id.includes(".")) {
      continue;
    }
    const [english, chinese] = ["en", CN.lang].map(
      (language) => readJson(join(GAMES, id, "i18n", `${language}.json`)).games,
    );
    for (const key of [id, `${id}Short`]) {
      words.set(english[key], chinese[key]);
    }
  }
  return words;
}

/** `html` (a page built from the `cn` side of its edition blocks) in Chinese. `missing` collects
 *  the texts that have no translation. */
export function inChinese(
  html: string,
  words: Words,
  root: string,
  missing = new Set<string>(),
): string {
  const translate = (text: string) => {
    const key = asKey(text);
    const chinese = words.get(key);
    if (chinese === undefined && HAS_WORD.test(key)) {
      missing.add(key);
    }
    return chinese;
  };
  const page = outsideCode(html, (markup) =>
    linksUnder(
      markup
        .replace(COMMENT, "")
        .replace(TEXT, (node, text: string) => {
          const chinese = translate(text);
          if (chinese === undefined) {
            return node;
          }
          const [before] = /^\s*/.exec(text) ?? [""];
          const [after] = /\s*$/.exec(text) ?? [""];
          return `>${before}${chinese}${after}<`;
        })
        .replace(TEXT_ATTRIBUTE, (attribute, start: string, text: string) => {
          // content= holds more than texts (sizes, colours), so only what the list has
          const chinese = start.includes("content=") ? words.get(asKey(text)) : translate(text);
          return chinese === undefined ? attribute : `${start}${chinese}"`;
        }),
      CN.base,
    ).replace(OWN_SITES, `$1$2${CN.base}/`),
  );
  const script = `<script>cnWords=${toAscii(scriptWords(words, root))}</script>`;
  return page
    .replace('<html lang="en">', `<html lang="${CN.lang}">`)
    .replace("</body>", () => `${script}</body>`);
}

/** The texts the scripts give t() that have no translation. */
export function missingScriptWords(words: Words, root: string): string[] {
  const source = scriptSource(root);
  return [...source.matchAll(/\bt\(\s*("(?:[^"\\]|\\.)*")/g)]
    .map((match) => JSON.parse(match[1]) as string)
    .filter((text) => !words.has(text));
}

/** the words the scripts look up, as JSON */
function scriptWords(words: Words, root: string): string {
  const source = scriptSource(root);
  const used = [...words].filter(
    ([english, chinese]) => english !== chinese && source.includes(JSON.stringify(english)),
  );
  return JSON.stringify(Object.fromEntries(used));
}

/** every script's source, in one text */
function scriptSource(root: string): string {
  const folder = resolve(root, SCRIPTS);
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .map((file) => readFileSync(join(folder, file), "utf8"))
    .join("\n");
}

/** JSON as plain ASCII that can't end the <script> it is in, as every inlined script here is */
const toAscii = (json: string) =>
  json.replace(
    /[^\x20-\x7e]|</g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
