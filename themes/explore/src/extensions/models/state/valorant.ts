// VALORANT: its guns and knives with their skins, its gun buddies and its agents. A skin is one unit with the
// levels that look different, and each has all of its colours in one file.
import type { Translate } from "../../../lib/dict.ts";
import { createFileLibrary, lookupKey } from "../../../lib/file-library.ts";
import { hasSoundLists, soundListUrl } from "../../../lib/sounds-url.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import { agentsLocale, agentsPageUrl, hasAgents } from "../../../lib/valorant.ts";
import { fileUrl, pictureOf } from "../../../lib/version-pictures.ts";
import { spelledOut } from "../../../lib/words.ts";
import { clipListOf, clipOf, labelsOf } from "./clips.ts";
import type { Colour, Form, ListedModel, Unit } from "./files.ts";
import type { Contents, Game, Heading, Names, TileLook, UnitLink } from "./games.ts";

interface Named {
  id: string;
  name: string;
}

/** what the finished files say about a skin, as far as this needs it */
export interface Skin extends Named {
  weapon: string;
  isStandard: boolean;
  picture: string | null;
  levels: unknown[];
  colours: { id: string; colour: string; swatch: string | null }[];
}

export interface Buddy extends Named {
  picture: string | null;
}

export interface Agent extends Named {
  role: Named;
  portraits: { icon: string | null };
}

interface Files {
  weapons: Named[];
  skins: Skin[];
  buddies: Buddy[];
  agents: Agent[];
}

/** what the game says about its things, as far as its files could be loaded */
export interface ValorantNames extends Files {
  version: string;
  langOf: (text: string) => string | undefined;
}

/** they do not move: the files have no animations of them */
const STILL = { isStill: true, hasNoPlayer: true };

/** a weapon lies in the tile */
const WIDE: TileLook = {
  width: 165,
  ratio: 1 / 2,
  look: "art-tile is-wide",
  picture: "is-whole is-weapon",
};

export const valorantGame: Game = {
  lists: [
    { id: "weapons", tile: WIDE, count: 1240, filter: "weapon", isLong: true, ...STILL },
    { id: "melee", tile: WIDE, count: 180, ...STILL },
    {
      id: "buddies",
      tile: { width: 108, ratio: 1, look: "art-tile is-square", picture: "is-whole" },
      count: 900,
      isLong: true,
      ...STILL,
    },
    { id: "agents", tile: { width: 158, ratio: 1, look: "art-tile is-square" }, count: 30 },
  ],
  hasSurfaces: true,
  openNames,
  linksOf,
  clipsOf,
  poseOf,
};

/** everything is seen from the side that the game's own pictures show: guns and knives lie across, and a gun
 *  buddy looks at the visitor */
function poseOf({ kind }: ListedModel) {
  if (kind === "agent") {
    return { start: { turn: -0.15, tilt: 0.08 } };
  }
  return { start: { turn: kind === "buddy" ? 2.45 : 1.25, tilt: 0.12 }, isHanging: true };
}

function openNames(version: string, ended: AbortSignal): Names {
  const kinds = ["weapons", "skins", "buddies", "agents"] as const;
  const files = createFileLibrary<Files>(version, [...kinds], agentsLocale(), ended, {
    // names and pictures are all that is needed of them
    light: { skins: {}, buddies: {} },
  });
  const { versionName, locale, lang, lists } = files;
  return {
    versionName,
    locale,
    lang,
    async load() {
      await Promise.all(kinds.map((kind) => files.want(kind).catch(() => undefined)));
      return (models) =>
        contentsOf(models, {
          version,
          weapons: lists.weapons.value,
          skins: lists.skins.value,
          buddies: lists.buddies.value,
          agents: lists.agents.value,
          langOf: (text) => (isEnglishIn(lang.value ?? window.CD.lang, text) ? "en" : lang.value),
        });
    },
  };
}

const ROLES = ["duelist", "initiator", "controller", "sentinel"];

/** the headings of the agents: a role that came later has the game's name, after the others */
function rolesOf({ agents, langOf }: ValorantNames): Heading[] {
  const later = new Map(
    agents.flatMap(({ role }) => (ROLES.includes(role.id) ? [] : [[role.id, role.name]])),
  );
  return [
    ...ROLES.map((id) => ({ id: `role_${id}` })),
    ...[...later].map(([id, name]) => ({ id: `role_${id}`, name, lang: langOf(name) })),
  ];
}

/** every thing that a model could be made of, and the headings: a gun has the game's name */
export function contentsOf(models: ListedModel[], names: ValorantNames): Contents {
  const { langOf } = names;
  const units = new Map<string, ListedModel[]>();
  for (const model of models.filter(({ file }) => file)) {
    const id = `${model.kind}/${model.id ?? model.key}`;
    units.set(id, [...(units.get(id) ?? []), model]);
  }

  const describe = describerOf(names);
  const known = new Set(names.weapons.map(({ id }) => id));
  const others = models.flatMap(({ weapon = "" }) =>
    weapon && !known.has(weapon) ? [weapon] : [],
  );
  const guns = [
    ...names.weapons,
    ...[...new Set(others)].map((id) => ({ id, name: spelledOut(id) })),
  ];
  const headings: Heading[] = [
    ...guns.map(({ id, name }) => ({ id, name, lang: langOf(name) })),
    { id: "buddies" },
    ...rolesOf(names),
    { id: "agents" },
  ];
  return { units: [...units.values()].map(describe), headings };
}

/** makes a unit of the models of one thing */
function describerOf(names: ValorantNames) {
  const { version, langOf } = names;
  const byId = <T extends Named>(things: T[]) => {
    const found = new Map(things.map((thing) => [lookupKey(thing.id), thing]));
    return (id: string) => found.get(lookupKey(id));
  };
  const [skinWith, buddyWith, agentWith] = [
    byId(names.skins),
    byId(names.buddies),
    byId(names.agents),
  ];

  return (models: ListedModel[]): Unit => {
    // the last level, which has the key of the skin, comes first and the first one last
    const [model] = models.sort((a, b) => a.key.length - b.key.length || (a.key > b.key ? -1 : 1));
    const id = model.id ?? model.key;
    const describe = (thing: Named | undefined, picture: string | null | undefined) => {
      const name = thing?.name || model.name || id;
      return {
        id: model.key,
        name,
        lang: langOf(name),
        about: "",
        cost: undefined,
        picture: picture ? fileUrl(version, picture) : "",
        page: thing?.id,
      };
    };

    if (model.kind === "buddy") {
      const buddy = buddyWith(id);
      const forms = [{ model, name: "", keys: [model.key] }];
      return { ...describe(buddy, buddy?.picture), list: "buddies", group: "buddies", forms };
    }
    if (model.kind === "agent") {
      const agent = agentWith(id);
      const group = agent ? `role_${agent.role.id}` : "agents";
      const forms = [{ model, name: "", keys: [model.key] }];
      return { ...describe(agent, agent?.portraits.icon), list: "agents", group, forms };
    }

    const skin = skinWith(id);
    return {
      ...describe(skin, skin?.picture),
      list: model.kind === "melee" ? "melee" : "weapons",
      group: model.weapon ?? model.kind,
      place: skin?.isStandard ? 0 : 1,
      forms: models.map((level) => ({
        model: level,
        name: "",
        level: models.length > 1 ? levelOf(level, skin) : undefined,
        keys: [level.key],
        colours: coloursOf(level, skin, names),
      })),
    };
  };
}

/** "ak_oni_lv1" is the first level; the skin itself is at its last */
const levelOf = ({ key }: ListedModel, skin: Skin | undefined) =>
  Number(/_?lv(\d+)$/.exec(key)?.[1] ?? skin?.levels.length ?? 0) || undefined;

/** the colours that the model has. The game has no swatch for a few: those get one from the model itself */
function coloursOf(
  { variants = [] }: ListedModel,
  skin: Skin | undefined,
  { version, langOf }: ValorantNames,
): Colour[] {
  const known = new Map(skin?.colours.map((colour) => [colour.id, colour]));
  return variants.map((id) => {
    const { colour = id, swatch = null } = known.get(id) ?? {};
    return { id, name: colour, lang: langOf(colour), swatch: pictureOf(version, swatch, 80) };
  });
}

/** the pages of the agents and their things, and an agent's voice lines */
function linksOf(version: string, { page }: Unit, { model }: Form): UnitLink[] {
  const kind = ({ buddy: "buddy", agent: "agent" } as const)[model.kind] ?? "skin";
  const links: UnitLink[] = [];
  if (page && hasAgents(version)) {
    // the skin of a weapon has a word of its own in some languages
    const text = kind === "skin" ? "skin_val" : kind;
    links.push({ href: agentsPageUrl(version, kind, page), text });
  }
  if (page && kind === "agent" && hasSoundLists(version)) {
    links.push({ href: soundListUrl(version, page), text: "sounds" });
  }
  return links;
}

/** what the makers write around the name of an animation */
const PREFIXES = ["charselect_", "cs_"];
const ENDING = /_(?:cosmetic|anim|loop)$/;

/** those that have a text on the page */
const NAMED = ["idle", "walk", "run", "jump", "intro"];

/** standing about comes first, then the shots of the screen where agents are picked, then walking */
const ORDER = [/idle/, /fidget|breath/, /intro/, /^(?!run|walk)/];

function clipsOf({ animations = [] }: ListedModel, _unit: Unit, t: Translate) {
  const names = animations.map(({ name }) => name);
  const labels = labelsOf(
    names.map((name) => name.replace(ENDING, "")),
    PREFIXES,
  );
  const labelOf = (label: string) => {
    const name = label.toLowerCase();
    return NAMED.includes(name) ? t(`clip_${name}`) : label;
  };

  // the plainest of them: "idle" and not "idle_fidget"
  const [start] = names
    .filter((name) => name.includes("idle"))
    .sort((a, b) => a.replace(/_?loop$/, "").length - b.replace(/_?loop$/, "").length);
  const placeOf = (name: string) => {
    const place = ORDER.findIndex((one) => one.test(name));
    return place < 0 ? ORDER.length : place;
  };
  const clips = names
    .map((name, i) => clipOf(name, labelOf(labels[i])))
    .sort((a, b) => placeOf(a.name) - placeOf(b.name))
    .sort((a, b) => Number(b.name === start) - Number(a.name === start));
  return clipListOf(clips, start);
}
