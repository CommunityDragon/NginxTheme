// The language that a game's texts are read in: the page's own one when the game has it, else English. A game can get
// more languages than are known here. The server's folders say which there are; that is looked up once a day, long
// after the page was drawn, and the texts are in that language from the next page on.
import { riotLocale } from "./localized.ts";
import { askService } from "./service.ts";
import { serviceUrl } from "./service-url.ts";

const ENGLISH = "en_us";
const AFTER_MS = 10_000;

const memoryOf = (game: string) => `cd.texts.${game}`;

/** remembers the language when the newest version has a file of it; the address of a file ends in its language */
async function lookUp(game: string, locale: string) {
  const folder = serviceUrl("json", `/${game}/latest/cdragon/names/`);
  const files = await askService<{ name: string }[]>(folder, new AbortController().signal);
  if (files.some(({ name }) => name === `${locale}.json`)) {
    window.CD.setStored(memoryOf(game), locale);
  }
}

/** Riot's name of the language; `known` are those that the game has had for long */
export function localeIn(game: string, known: RegExp) {
  const locale = riotLocale();
  if (locale === "" || known.test(locale)) {
    return locale || ENGLISH;
  }

  const today = new Date().toISOString().slice(0, 10);
  const lookedUp = `${locale} ${today}`;
  const remembered = window.CD.getStored(memoryOf(game));
  if (remembered === locale) {
    return locale;
  }
  if (remembered !== lookedUp) {
    window.CD.setStored(memoryOf(game), lookedUp);
    setTimeout(() => lookUp(game, locale).catch(() => undefined), AFTER_MS);
  }
  return ENGLISH;
}
