// 2XKO: its fighters in all of their costumes, and what they bring into a fight. A costume and its things are
// one unit, in the same colours. The costumes that have things are in a list of their own as well, whose tiles
// say which and lead to the first of them.
import type { Translate } from "../../../lib/dict.ts";
import { createFileLibrary, lookupKey } from "../../../lib/file-library.ts";
import { nameList } from "../../../lib/name-list.ts";
import { hasSoundLists, soundListUrl } from "../../../lib/sounds-url.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import { fightersLocale, fightersPageUrl, hasFighters } from "../../../lib/two-xko.ts";
import { fileUrl, pictureOf } from "../../../lib/version-pictures.ts";
import { spelledOut, wordFor } from "../../../lib/words.ts";
import { clipListOf, clipOf } from "./clips.ts";
import type { Colour, Form, ListedModel, Unit } from "./files.ts";
import type { Contents, Game, Names, UnitLink } from "./games.ts";

/** what the finished files say about a fighter, as far as this needs it */
export interface Fighter {
  id: string;
  name: string;
  portraits: { small: string | null };
  moves: { id: string; name: string }[];
}

/** a costume of a fighter */
export interface Costume {
  id: string;
  name: string;
  fighter: string;
  isBase: boolean;
  picture: string | null;
  colours: { id: string; name: string; isDefault: boolean; picture: string | null }[];
}

/** what the game says about its fighters, as far as its files could be loaded */
export interface FighterNames {
  version: string;
  fighters: Fighter[];
  costumes: Costume[];
  langOf: (text: string) => string | undefined;
}

const LOOK = {
  tile: { width: 158, ratio: 1, look: "art-tile is-square" },
  filter: "fighter",
  hasFaces: true,
  hasColours: true,
};

export const twoXkoGame: Game = {
  lists: [
    { id: "fighters", count: 139, ...LOOK },
    { id: "props", count: 83, ...LOOK },
  ],
  project: "lion",
  hasSurfaces: true,
  openNames,
  linksOf,
  clipsOf,
  poseOf,
};

/** a fighter faces the other one, and the game shows them from their side */
function poseOf({ kind }: ListedModel) {
  return kind === "prop"
    ? { start: { turn: -1.2, tilt: 0.2 }, isHanging: true }
    : { start: { turn: -1.3, tilt: 0.08 } };
}

function openNames(version: string, ended: AbortSignal): Names {
  const files = createFileLibrary<{ fighters: Fighter[]; skins: Costume[] }>(
    version,
    ["fighters", "skins"],
    fightersLocale(),
    ended,
  );
  const { versionName, locale, lang, lists } = files;
  return {
    versionName,
    locale,
    lang,
    async load() {
      const wanted = [files.want("fighters"), files.want("skins")];
      await Promise.all(wanted.map((file) => file.catch(() => undefined)));
      return (models) =>
        contentsOf(models, {
          version,
          fighters: lists.fighters.value,
          costumes: lists.skins.value,
          langOf: (text) => (isEnglishIn(lang.value ?? window.CD.lang, text) ? "en" : lang.value),
        });
    },
  };
}

/** the costumes with what belongs to each, and those with things once more, under their fighters */
export function contentsOf(models: ListedModel[], names: FighterNames): Contents {
  const { version, langOf } = names;
  const fighters = new Map(names.fighters.map((one) => [one.id, one]));
  const costumes = new Map(names.costumes.map((one) => [lookupKey(one.id), one]));
  const { compare } = new Intl.Collator(window.CD.lang, { numeric: true });
  const props = models.filter(({ kind }) => kind === "prop");

  /** what belongs to a costume */
  const thingsOf = (id: string | undefined, costume: Costume | undefined) =>
    props
      .filter((prop) => prop.id === id)
      .map(
        (model): Form => ({
          model,
          name: thingName(model),
          lang: "en",
          keys: [model.key],
          colours: coloursOf(model, costume, names),
        }),
      )
      .sort((a, b) => compare(a.name, b.name));

  const units = models
    .filter(({ kind }) => kind !== "prop")
    .map((model): Unit => {
      const costume = costumes.get(lookupKey(model.id ?? model.key));
      const fighter = fighters.get(model.fighter ?? "");
      const name = costume?.name ?? model.name ?? model.key;
      const owner = fighter?.name ?? model.fighter ?? "";
      const colours = coloursOf(model, costume, names);
      const own: Form = { model, name: owner, lang: langOf(owner), keys: [model.key], colours };

      return {
        id: model.key,
        name,
        lang: langOf(name),
        list: "fighters",
        group: model.fighter ?? "",
        place: model.kind === "fighter" ? 0 : 1,
        // "Ahri" and "Arcade Ahri" say it already
        about: name.includes(owner) ? "" : owner,
        cost: undefined,
        picture: costume?.picture ? fileUrl(version, costume.picture) : "",
        forms: [own, ...thingsOf(model.id, costume)],
        page: costume?.id,
        moves: new Map(fighter?.moves.map((move) => [move.id, move.name])),
      };
    })
    .sort((a, b) => (a.place ?? 0) - (b.place ?? 0) || compare(a.name, b.name));

  const withThings = units.flatMap((unit, place): Unit[] => {
    const [, ...others] = unit.forms;
    const about = nameList(others.map(({ name }) => name));
    const [first] = others;
    return first
      ? [{ ...unit, id: first.model.key, about, place, list: "props", forms: [], page: "" }]
      : [];
  });
  const headings = [...new Set(units.map(({ group }) => group))]
    .map((id) => {
      const { name = spelledOut(id), portraits } = fighters.get(id) ?? {};
      const picture = pictureOf(version, portraits?.small ?? null, 80);
      return { id, name, lang: langOf(name), picture };
    })
    .sort((a, b) => compare(a.name, b.name));
  return { units: [...units, ...withThings], headings };
}

/** the colours that the model has, by the names in the game. Most have no picture: those that a costume has
 *  are of the fighter */
function coloursOf(
  { variants = [] }: ListedModel,
  costume: Costume | undefined,
  names: FighterNames,
) {
  const known = new Map(costume?.colours.map((colour) => [colour.id, colour]));
  return variants.map((id): Colour => {
    const { name = id, isDefault } = known.get(id) ?? {};
    return { id, name: isDefault ? "" : name, lang: names.langOf(name) };
  });
}

/** names that the makers write as one word */
const THINGS: Record<string, string> = {
  bola_ult: "Large bola",
  chomper: "Flame chomper",
  crmhands: "Hands",
  gunshell: "Gun shell",
  iceshield: "Ice shield",
  largeshuriken: "Large shuriken",
  laststand_mushroom: "Last stand mushroom",
  mightyporo: "Mighty poro",
  poroball: "Poro ball",
  s2_superghouls: "Super ghouls",
  smdr: "Super Mega Death Rocket",
  smokebomb: "Smoke bomb",
  ultmushroom: "Giant mushroom",
  ultmushroom_foreground: "Giant mushroom, front",
  unbreakableshield: "Unbreakable shield",
  wraitharm: "Wraith arm",
};

/** the makers have only English names for the things: "akalibase_kunai" is "Kunai" */
function thingName({ key, id = "" }: ListedModel) {
  const own = key.startsWith(`${id}_`) ? key.slice(id.length + 1) : key;
  const words = own.replaceAll("_", " ");
  return THINGS[own] ?? words.charAt(0).toUpperCase() + words.slice(1);
}

function linksOf(version: string, unit: Unit, { model }: Form): UnitLink[] {
  const links: UnitLink[] = [];
  const { fighter = "" } = model;
  if (hasFighters(version)) {
    links.push({ href: fightersPageUrl(version, "fighter", fighter), text: "fighter" });
    if (unit.page) {
      links.push({ href: fightersPageUrl(version, "skin", unit.page), text: "skin" });
    }
  }
  if (hasSoundLists(version)) {
    links.push({ href: soundListUrl(version, fighter), text: "sounds" });
  }
  return links;
}

/** the buttons of what every fighter has, as the game writes them */
const BUTTONS: Record<string, string> = { light: "L", medium: "M", heavy: "H", s1: "S1", s2: "S2" };

/** what every fighter does, in the order of the files: a move by its name in the game */
function clipsOf({ animations = [] }: ListedModel, { moves }: Unit, t: Translate) {
  const clips = animations.map(({ name, role = "", move = "" }) => ({
    ...clipOf(name, moves?.get(move) ?? (role ? wordFor(t, "clip", role) : name)),
    hint: role === "super" ? t("clip_super") : BUTTONS[role],
  }));
  return clipListOf(clips, animations.find(({ role }) => role === "idle")?.name);
}
