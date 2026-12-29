// Game data in the UI language for the game-data views: Riot's locale for it, the JSON read from
// that locale's folder, its lang attribute, and the data's HTML as plain text.

const CD = window.CD;

/** a failed request: its URL and status (0: no response, -1: not JSON) */
export class HttpError extends Error {
  declare url: string;
  declare status: number;
  constructor(url: string, status: number) {
    super(`${status} ${url}`);
    this.url = url;
    this.status = status;
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new HttpError(url, 0);
  }
  if (!response.ok) {
    throw new HttpError(url, response.status);
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new HttpError(url, -1);
  }
}

// UI language -> Riot's locale: the folders under game data global/ and cdragon/tft/<locale>.json.
// Riot has no Dutch: nl reads the default (English) data, as English does.
const RIOT_LOCALES: Record<string, string> = {
  de: "de_de",
  es: "es_es",
  "es-MX": "es_mx",
  fr: "fr_fr",
  it: "it_it",
  pl: "pl_pl",
  pt: "pt_br",
  ru: "ru_ru",
  tr: "tr_tr",
  cs: "cs_cz",
  el: "el_gr",
  hu: "hu_hu",
  ro: "ro_ro",
  ja: "ja_jp",
  ko: "ko_kr",
  zh: "zh_cn",
  "zh-TW": "zh_tw",
  "zh-HK": "zh_tw",
  th: "th_th",
  vi: "vi_vn",
  id: "id_id",
  ar: "ar_ae",
};

/** Riot's locale for the UI language, "" when Riot has none (the data is English then) */
export const riotLocale = (lang = CD.lang) =>
  RIOT_LOCALES[lang] || RIOT_LOCALES[lang.split("-")[0]] || "";

/** a lang attribute for game data in Riot locale `loc` ("default" / "en_us" are English), or
 * undefined when it is the page's language anyway */
export const langAttributeOf = (locale: string) => {
  const match = /^([a-z]{2})_([a-z]{2})$/.exec(locale);
  const lang = !match || match[1] === "en" ? "en" : `${match[1]}-${match[2].toUpperCase()}`;
  if (match?.[1] === "zh") {
    // Simplified and Traditional Chinese are written differently
    return locale === riotLocale() ? undefined : lang;
  }
  return lang.split("-")[0] === CD.lang.split("-")[0] ? undefined : lang;
};

/** a game-data JSON in the UI language: a URL under global/default/ is read from the language's
 * folder first, then (missing there) from default/. Resolves to the data and its Riot locale. */
export async function getLocalized<T>(url: string): Promise<[T, string]> {
  const locale = riotLocale();
  const localizedUrl = url.replace("/global/default/", `/global/${locale}/`);
  if (locale && localizedUrl !== url) {
    try {
      return [await fetchJson<T>(localizedUrl), locale];
    } catch {}
  }
  return [await fetchJson<T>(url), /\/global\/([a-z]{2}_[a-z]{2})\//.exec(url)?.[1] || "default"];
}

/** HTML from the game data (descriptions, tooltips) as plain text with its line breaks */
export const textFromHtml = (html?: string | null) =>
  html
    ? (
        new DOMParser().parseFromString(html.replace(/<br\s*\/?>|<hr\s*\/?>/gi, "\n"), "text/html")
          .body.textContent || ""
      )
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : "";
