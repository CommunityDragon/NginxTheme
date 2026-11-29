// Game data in the UI language for the game-data views: Riot's locale for it, the JSON read from
// that locale's folder, its lang attribute, and the data's HTML as plain text.

const CD = window.CD;

/** a failed request: its URL and status (0: no response, -1: not JSON) */
export class HttpErr extends Error {
  declare u: string;
  declare s: number;
  constructor(u: string, s: number) {
    super(`${s} ${u}`);
    this.u = u;
    this.s = s;
  }
}
async function getJSON<T>(u: string): Promise<T> {
  let r: Response;
  try {
    r = await fetch(u);
  } catch {
    throw new HttpErr(u, 0);
  }
  if (!r.ok) throw new HttpErr(u, r.status);
  try {
    return (await r.json()) as T;
  } catch {
    throw new HttpErr(u, -1);
  }
}

// UI language -> Riot's locale: the folders under game data global/ and cdragon/tft/<locale>.json.
// Riot has no Dutch: nl reads the default (English) data, as English does.
const LOC: Record<string, string> = {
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
export const riot = (l = CD.lang) => LOC[l] || LOC[l.split("-")[0]] || "";
/** a lang attribute for game data in Riot locale `loc` ("default" / "en_us" are English), or
 * undefined when it is the page's language anyway */
export const langOf = (loc: string) => {
  const m = /^([a-z]{2})_([a-z]{2})$/.exec(loc);
  const l = !m || m[1] === "en" ? "en" : `${m[1]}-${m[2].toUpperCase()}`;
  return l.split("-")[0] === CD.lang.split("-")[0] ? undefined : l;
};
/** a game-data JSON in the UI language: a URL under global/default/ is read from the language's
 * folder first, then (missing there) from default/. Resolves to the data and its Riot locale. */
export async function getLoc<T>(u: string): Promise<[T, string]> {
  const l = riot();
  const lu = u.replace("/global/default/", `/global/${l}/`);
  if (l && lu !== u)
    try {
      return [await getJSON<T>(lu), l];
    } catch {}
  return [await getJSON<T>(u), /\/global\/([a-z]{2}_[a-z]{2})\//.exec(u)?.[1] || "default"];
}

/** HTML from the game data (descriptions, tooltips) as plain text with its line breaks */
export const txt = (s?: string | null) =>
  s
    ? (
        new DOMParser().parseFromString(s.replace(/<br\s*\/?>|<hr\s*\/?>/gi, "\n"), "text/html")
          .body.textContent || ""
      )
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
    : "";
