// Legends of Runeterra's lists: the champions with their other forms and their skins, the followers and the other
// cards that speak, the guardians, the boards, and what belongs to nobody.
import { createFileLibrary, lookupKey } from "../../../lib/file-library.ts";
import { cardsLocale, cardsPageUrl, hasCards } from "../../../lib/runeterra.ts";
import { askService } from "../../../lib/service.ts";
import type { Side } from "../../../lib/small-picture.ts";
import { pictureOf } from "../../../lib/version-pictures.ts";
import { ownText, wordFor } from "../../../lib/words.ts";
import type { Line, ListedSounds, SoundKind, SoundList } from "./files.ts";
import type { Entry, NameSources, Names, Said, SkinChoice } from "./games.ts";
import { asWords, withoutNumber } from "./words.ts";

interface Card {
  id: string;
  name: string;
  isChampion: boolean;
  /** what a champion needs for the next level, null on the last one */
  levelUp: { description: string } | null;
  picture: string | null;
}

/** a guardian or a board */
interface Owned {
  id: string;
  name: string;
  released: string | null;
  isCollectible: boolean;
  picture: string | null;
}

interface Files {
  cards: Card[];
  champions: { id: string; card: string }[];
  guardians: Owned[];
  boards: Owned[];
}

const FILES: (keyof Files)[] = ["cards", "champions", "guardians", "boards"];

/** the parts of the side column for the kinds of cards; every other kind of card is with the spells */
const GROUPS: Record<string, string> = { champion: "champions", unit: "followers" };

/** what the lists of nobody's sounds are; another one has its name from the files */
const OTHERS: Record<string, string> = {
  animationbank: "list_animations",
  duplicatedsoundsbank: "list_shared",
  shared: "list_other",
  uisoundbank: "list_interface",
  others: "list_others",
  unnamed: "list_unnamed",
};

/** what the makers' names of effects start with: "sfx_un_s08_" */
const MAKERS_START = /^(?:sfx_)?(?:ch|un|sp|lm)_(?:s\d+_)?/;

/** the one that the others are looks of comes first: it came out first, and has the shortest name */
const plainFirst = (one: Owned, other: Owned) =>
  Number(other.isCollectible) - Number(one.isCollectible) ||
  (one.released ?? "9").localeCompare(other.released ?? "9") ||
  one.name.length - other.name.length;

/** the cards of a list that have a voice of their own; without any the first one speaks for all */
const formsIn = ({ forms, cards = [] }: ListedSounds) => forms ?? cards.slice(0, 1);

/** the level of a champion's card among those of the same name; undefined when the cards do not tell */
export function levelOf(card: Card, cards: Card[]) {
  const steps = [...new Set(cards.flatMap(({ levelUp }) => levelUp?.description ?? []))];
  const step = card.levelUp ? steps.indexOf(card.levelUp.description) : steps.length;
  // with one step more nobody knows which of those in the middle comes first
  return steps.length > 0 && steps.length < 3 ? step + 1 : undefined;
}

/** a line about several cards is one line for each of them; `listOf` says in whose list a card is */
export function eachPartner(line: Line, listOf: (card: string) => string | undefined): Line[] {
  const { more = [], ...first } = line;
  const { with: _, withSkin, side, speaks, reply, ...own } = first;
  return [first, ...more.map((other) => ({ ...own, ...other }))].map((one) =>
    one.reply ? { ...one, replyIn: listOf(one.with ?? "") } : one,
  );
}

export async function loadRuneterraNames(sources: NameSources): Promise<Names> {
  const { version, index, t, translated, signal } = sources;
  const library = createFileLibrary<Files>(version, FILES, cardsLocale(), signal, {
    light: { cards: { word: "card" }, champions: { word: "champion" } },
  });
  // without one of them its names are the ids
  await Promise.allSettled(FILES.map((file) => library.want(file)));

  const lang = library.lang.value;
  const cardOf = (id = "") => library.byId.cards.value.get(lookupKey(id));
  const faceOf = (picture: string | null = null, side: Side = 320) =>
    pictureOf(version, picture, side);
  const lists = new Map(index.lists.map((list) => [list.id, list]));
  const listOfCard = new Map(
    index.lists.flatMap(({ id, cards = [] }) => cards.map((card) => [card, id])),
  );
  const championOf = new Map(library.lists.champions.value.map(({ id, card }) => [card, id]));
  /** the names and pictures of the skins, which only the lists themselves have */
  const skins = new Map<string, SkinChoice[]>();

  function ofCards(list: ListedSounds, cards: string[]): Omit<Entry, "counts"> {
    const [first] = cards;
    const { name = first, picture } = cardOf(first) ?? {};
    const champion = championOf.get(first);
    return {
      id: list.id,
      group: GROUPS[list.kind ?? ""] ?? "cards",
      name,
      lang,
      picture: faceOf(picture),
      aliases: champion ? [...cards, champion] : cards,
      search: cards.flatMap((card) => cardOf(card)?.name ?? []),
      page: hasCards(version) ? cardsPageUrl(version, "card", first) : undefined,
    };
  }

  /** all looks of a guardian share its sounds */
  function ofOwned(list: ListedSounds, kind: "guardians" | "boards"): Omit<Entry, "counts"> {
    const ids = list[kind] ?? [];
    const found = ids.flatMap((id) => library.byId[kind].value.get(lookupKey(id)) ?? []);
    const [plain] = found.sort(plainFirst);
    const isPage = plain && hasCards(version);
    return {
      id: list.id,
      group: kind,
      name: plain?.name || asWords(list.id.replace(/^[a-z]+_/, "")),
      lang: plain && lang,
      picture: faceOf(plain?.picture),
      aliases: ids,
      search: found.map(({ name }) => name),
      page: isPage ? cardsPageUrl(version, kind.slice(0, -1), plain.id) : undefined,
    };
  }

  function entryOf(list: ListedSounds): Entry {
    const { id, kind = "", cards, voice, effects, music } = list;
    const counts = { voice, effects, music };
    if (cards) {
      return { ...ofCards(list, cards), counts };
    }
    if (kind === "guardian" || kind === "board") {
      return { ...ofOwned(list, `${kind}s`), counts };
    }
    const name = OTHERS[id] ? t(OTHERS[id]) : translated(asWords(id));
    return { id, group: "others", name, counts };
  }

  /** the forms in the order of their levels, then the skins; none for a card that has only one voice */
  function skinsOf(id: string): SkinChoice[] {
    const list = lists.get(id);
    const forms = list ? formsIn(list).flatMap((form) => cardOf(form) ?? []) : [];
    const [first] = forms;
    if (!list || forms.length + (list.skins?.length ?? 0) < 2) {
      return [];
    }

    const levels = (list.cards ?? [])
      .flatMap((card) => cardOf(card) ?? [])
      .filter(({ name, isChampion }) => isChampion && name === first?.name);
    const choices = forms.map((form) => ({
      id: form.id,
      name: form.name,
      level: levels.includes(form) ? levelOf(form, levels) : undefined,
      picture: faceOf(form.picture),
    }));

    return [
      ...choices
        .sort((a, b) => (a.level ?? levels.length + 1) - (b.level ?? levels.length + 1))
        .map(({ level, ...choice }) => ({
          ...choice,
          name: level ? `${choice.name} · ${t("levelN", { n: level })}` : choice.name,
        })),
      ...(skins.get(id) ?? (list.skins ?? []).map((skin) => ({ id: skin, name: skin }))),
    ];
  }

  /** the skins of the list with their names, and a line for each card that it is about */
  function opened(list: SoundList): SoundList {
    const locale = cardsLocale();
    skins.set(
      list.id,
      (list.skins ?? []).map(({ id, name, picture }) => ({
        id,
        name: name?.[locale] ?? name?.en_us ?? id,
        picture: faceOf(picture),
      })),
    );
    const voice = list.voice?.flatMap((line) => eachPartner(line, (card) => listOfCard.get(card)));
    return { ...list, voice };
  }

  /** whose voice it is among the forms and skins; undefined when all of them have it */
  function voicesOf(line: Line, list: ListedSounds) {
    if (line.skin) {
      return [String(line.skin)];
    }
    const forms = formsIn(list);
    const own = line.cards?.filter((card) => forms.includes(card)) ?? [];
    return line.cards && own.length === 0 ? forms.slice(0, 1) : line.cards && own;
  }

  function saidIn(line: Line, list: ListedSounds): Said {
    const { with: other, side, detail, cards = [] } = line;
    // the comics and the tutorials are the only ones that the game has the words of
    const text = line.text?.[cardsLocale()] ?? line.text?.en_us;
    if (text) {
      return { moment: line.moment ?? "other", title: text, lang };
    }
    if (!list.cards) {
      const words = list.kind === "unnamed" ? line.id : asWords(withoutNumber(line.id));
      return { moment: line.moment ?? "any", title: words.replace(/^Vo /, "") };
    }

    // a skin of a champion can speak on both levels, which can have two names
    const speaker = line.skin ? cardOf(cards[0])?.name : undefined;
    const parts = [
      speaker !== cardOf(list.id)?.name && speaker,
      other && (cardOf(other)?.name ?? other),
      side && t(side),
      detail && wordFor(t, "detail", detail, translated(asWords(detail))),
    ];
    const title = parts.filter(Boolean).join(" · ");

    return {
      moment: line.speaks ? "conversation" : (line.moment ?? "other"),
      title: title || t("general"),
      isGeneral: title === "",
      lang,
      about: other,
      skins: voicesOf(line, list),
    };
  }

  /** what a card is heard with at a moment needs no other name */
  function heardIn(line: Line, list: ListedSounds): Said {
    const isGeneral = list.cards !== undefined && line.moment !== undefined;
    const words = translated(asWords(line.id.replace(MAKERS_START, "")));
    return { moment: line.moment ?? "any", title: isGeneral ? t("general") : words, isGeneral };
  }

  return {
    entries: index.lists.map(entryOf),
    skinsOf,
    opened,
    titleOf: (moment) => ownText(t, `lor_${moment}`),
    person(id) {
      const card = cardOf(id);
      return card && { name: card.name, picture: faceOf(card.picture, 80) };
    },
    read: (line: Line, kind: SoundKind, list: ListedSounds) =>
      kind === "voice" ? saidIn(line, list) : heardIn(line, list),
    async everyName() {
      const url = `/${version}/cdragon/sounds/names.json`;
      type ByLanguage = Record<string, string[]>;
      const { names } = await askService<{ names: Record<string, ByLanguage> }>(url, signal);
      return new Map(Object.entries(names).map(([id, its]) => [id, Object.values(its).flat()]));
    },
  };
}
