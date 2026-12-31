// A character's skins for a picker (components/SkinStrip): a champion's with their names, tiles and
// chromas from the client's data, any other character's by number from the listing of its skins folder.
import { fetchWatched } from "./fetch-watched";
import { gameDataRoot, lolGameDataUrl } from "./game-data";
import { getLocalized } from "./localized";
import { serviceUrl } from "./service-url";

/** a skin's recolour */
export interface Chroma {
  number: number;
  name: string;
  /** one or two CSS colours */
  colors: string[];
  /** its picture, "" for none */
  tile: string;
}

export interface SkinOption {
  number: number;
  /** "" for a skin that is only known by its number */
  name: string;
  /** its picture, "" for none */
  tile: string;
  chromas: Chroma[];
}

/** the skins, and the language of their names ("" when they have none) */
export interface SkinList {
  /** the champion's name, "" for any other character */
  owner: string;
  skins: SkinOption[];
  locale: string;
}

/** a skin's id is its champion's times this, plus its number: 103007 */
const SKINS_PER_CHAMPION = 1000;

interface ChampionJson {
  name: string;
  title: string;
  skins: {
    id: number;
    name: string;
    tilePath?: string;
    chromas?: { id: number; name: string; colors?: string[]; chromaPath?: string }[];
  }[];
}

export async function loadSkins(patch: string, character: string): Promise<SkinList> {
  return (
    (await championSkins(patch, character).catch(() => undefined)) ??
    (await listedSkins(patch, character).catch(() => ({ owner: "", skins: [], locale: "" })))
  );
}

/** "Ahri", and in Chinese, where the game has the name everybody uses as the title, "九尾妖狐 阿狸" */
export const fullName = (name: string, title: string) =>
  window.CD.lang.startsWith("zh") ? `${name} ${title}` : name;

/** the skin of a number, or the skin whose chroma it is */
export const findOption = (list: SkinList | undefined, number: number) =>
  list?.skins.find(
    (skin) => skin.number === number || skin.chromas.some((chroma) => chroma.number === number),
  );

/** the skin or the chroma of a number */
export function findSkin(list: SkinList | undefined, number: number) {
  const skin = findOption(list, number);
  return skin?.chromas.find((chroma) => chroma.number === number) ?? skin;
}

/** a champion's skins, undefined for any other character */
export async function championSkins(
  patch: string,
  character: string,
): Promise<SkinList | undefined> {
  const root = `${gameDataRoot(patch)}v1/`;
  const summary: { id: number; alias: string }[] = await fetchWatched(
    `${root}champion-summary.json`,
  ).then((response) => response.json());
  const champion = summary.find(({ alias }) => alias.toLowerCase() === character);
  if (champion === undefined) {
    return undefined;
  }

  const [{ name: owner, title, skins }, locale] = await getLocalized<ChampionJson>(
    `${root}champions/${champion.id}.json`,
  );
  return {
    owner: fullName(owner, title),
    locale,
    skins: skins.map(({ id, name, tilePath, chromas }) => ({
      number: id % SKINS_PER_CHAMPION,
      name,
      tile: lolGameDataUrl(patch, tilePath),
      chromas: (chromas ?? []).map((chroma) => ({
        number: chroma.id % SKINS_PER_CHAMPION,
        name: chroma.name,
        colors: chroma.colors ?? [],
        tile: lolGameDataUrl(patch, chroma.chromaPath),
      })),
    })),
  };
}

async function listedSkins(patch: string, character: string): Promise<SkinList> {
  const url = serviceUrl("json", `/${patch}/game/data/characters/${character}/skins/`);
  const files: { name: string }[] = await fetchWatched(url).then((response) => response.json());
  const skins = files
    .flatMap(({ name }) => /^skin(\d+)\.bin\.json$/.exec(name)?.slice(1).map(Number) ?? [])
    .sort((a, b) => a - b)
    .map((number) => ({ number, name: "", tile: "", chromas: [] }));
  return { owner: "", skins, locale: "" };
}
