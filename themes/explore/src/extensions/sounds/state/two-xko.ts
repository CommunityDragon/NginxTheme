// 2XKO's lists: the fighters, with the skins that have a voice or sounds of their own, and what belongs to
// nobody.
import { createFileLibrary, lookupKey } from "../../../lib/file-library.ts";
import type { Side } from "../../../lib/small-picture.ts";
import { fightersLocale, fightersPageUrl } from "../../../lib/two-xko.ts";
import { pictureOf } from "../../../lib/version-pictures.ts";
import { wordFor } from "../../../lib/words.ts";
import type { Line, ListedSounds, SoundKind } from "./files.ts";
import type { Entry, NameSources, Names, Said } from "./games.ts";
import { asWords, withoutNumber } from "./words.ts";

interface Fighter {
  id: string;
  name: string;
  portraits: { small: string | null };
  moves: { name: string; input: string | null }[];
}

interface Skin {
  id: string;
  name: string;
  fighter: string;
  isBase: boolean;
  picture: string | null;
}

interface Files {
  fighters: Fighter[];
  skins: Skin[];
}

/** what a name starts with besides whose it is: the kind of sound */
const KIND_WORDS = /^(?:play_)?(?:sfx|vo|mus|env)_/;

/** what its moment says already, and the buttons, which its move says */
const SAID_BEFORE =
  /^(?:vo|intro|taunt|special|ult|super|defense|def|assist|tag(?:_in)?|thw|normals|hitreacts|nav)(?:_|$)/;

const BUTTON_WORDS = /^(?:s1s2|s[12]|std|crc|fwd|back|air|cast|super|ult|lvl\d)(?:_|$)/;

/** who is called when they are picked: "akaliselectcallout" */
const CALLED = /selectcallout$/;

/** a name without what `start` finds at its beginning, again and again */
function without(name: string, start: RegExp): string {
  const rest = name.replace(start, "");
  return rest === name ? name : without(rest, start);
}

export async function loadTwoXkoNames(sources: NameSources): Promise<Names> {
  const { version, index, t, translated, signal } = sources;
  const library = createFileLibrary<Files>(
    version,
    ["fighters", "skins"],
    fightersLocale(),
    signal,
  );
  await Promise.all([
    library.want("fighters").catch(() => undefined),
    library.want("skins").catch(() => undefined),
  ]);
  const lang = library.lang.value;
  const fighterOf = (id = "") => library.byId.fighters.value.get(lookupKey(id));
  const faceOf = (id = "", side: Side = 320) =>
    pictureOf(version, fighterOf(id)?.portraits.small ?? null, side);

  function entryOf(list: ListedSounds): Entry {
    const { id, fighter, voice, effects, music } = list;
    const counts = { voice, effects, music };
    if (!fighter) {
      return { id, group: "others", name: wordFor(t, "list", id, translated(asWords(id))), counts };
    }
    return {
      id,
      group: "fighters",
      name: fighterOf(fighter)?.name ?? asWords(fighter),
      lang,
      picture: faceOf(fighter),
      page: fightersPageUrl(version, "fighter", fighter),
      counts,
    };
  }

  /** the plain one first */
  const skinsOf = (fighter: string) =>
    library.lists.skins.value
      .filter((skin) => skin.fighter === fighter)
      .sort((a, b) => Number(b.isBase) - Number(a.isBase))
      .map(({ id, name, picture }) => ({
        id,
        name,
        picture: pictureOf(version, picture, 320),
      }));

  /** the skin in the name of an effect: "ahri_arcade_a1_cast" is of ahriarcade. The words of a skin can
   *  begin as those of another one do, so the longest name counts */
  function skinIn(name: string, fighter: string) {
    const letters = name.replaceAll("_", "");
    return library.lists.skins.value
      .filter((skin) => skin.fighter === fighter && letters.startsWith(skin.id))
      .sort((a, b) => b.id.length - a.id.length)[0]?.id;
  }

  /** a name without the words that make up the start: "ahri_arcade_a1_cast" without "ahriarcade" */
  function withoutStart(name: string, start: string) {
    let left = start.replaceAll("_", "");
    const words = name.split("_");
    while (words.length > 1 && left !== "" && left.startsWith(words[0])) {
      left = left.slice(words[0].length);
      words.shift();
    }
    return words.join("_");
  }

  /** what is left of a name to say, in words */
  const saidIn = (name: string) => (name === "" ? "" : translated(asWords(name)));

  function voiceTitle(line: Line, own: string, fighter: string) {
    if (line.mood) {
      return wordFor(t, "mood", line.mood, translated(asWords(line.mood)));
    }
    const said = without(own, SAID_BEFORE);
    const move = fighterOf(fighter)?.moves.find(({ input }) => input && input === line.input);
    const rest = move ? without(said, BUTTON_WORDS) : said;
    const words = saidIn(withoutNumber(rest).replace(/^\d+$/, ""));
    return [move?.name, words].filter(Boolean).join(" · ");
  }

  function ofFighter(line: Line, kind: SoundKind, fighter: string): Said {
    const plain = skinsOf(fighter)[0]?.id;
    const name = line.id.replace(KIND_WORDS, "");
    if (kind === "voice") {
      const skin = String(line.skin ?? plain);
      const own = withoutStart(name, skin);
      const other = line.with && fighterOf(line.with);
      const title = other ? other.name : voiceTitle(line, own, fighter);
      return {
        moment: other ? "conversation" : (MOMENTS[line.moment ?? ""] ?? line.moment ?? "other"),
        title: title || t("general"),
        isGeneral: title === "",
        lang,
        about: line.with,
        skins: [skin],
      };
    }

    const skin = skinIn(name, fighter) ?? plain;
    const own = withoutStart(withoutStart(name, skin ?? ""), fighter).replace(/^base_/, "");
    return {
      moment: "any",
      title: saidIn(own),
      skins: kind === "music" || !skin ? undefined : [skin],
    };
  }

  /** the announcer says the fighters' names */
  function ofNobody(line: Line): Said {
    const name = line.id.replace(KIND_WORDS, "").replace(/^announcer_(?:gameplay|menu)_/, "");
    const words = name.split("_");
    const called = words.find((word) => fighterOf(word.replace(CALLED, "")));
    const about = called?.replace(CALLED, "");
    const others = words.filter((word) => word !== called).join("_");
    return {
      moment: "any",
      title: [about && fighterOf(about)?.name, saidIn(others)].filter(Boolean).join(" · "),
      about: line.id.startsWith("vo_") ? about : undefined,
    };
  }

  return {
    entries: index.lists.map(entryOf),
    person(id) {
      const fighter = fighterOf(id);
      return fighter && { name: fighter.name, picture: faceOf(id, 80) };
    },
    read: (line, kind, { fighter }) => (fighter ? ofFighter(line, kind, fighter) : ofNobody(line)),
    skinsOf,
  };
}

/** what the moments of the files are on the page, when they have another name there */
const MOMENTS: Record<string, string> = { movement: "move" };
