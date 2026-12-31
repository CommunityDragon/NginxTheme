// The fourth star, which champions reach in a few sets and only with a certain trait, item or augment. The files have
// it apart from the three that every champion has: here its numbers join theirs.
import { ranksIn } from "../../../lib/game-text.ts";
import { LIST_KINDS, type ListKind, MOST_STARS, PARAMETERS } from "./address.ts";
import type { Champion, FourthStar } from "./files";

/** how many stars there are where there is a fourth one */
export const WITH_FOURTH = MOST_STARS + 1;

/** the fourth star of a champion, if the files have a number or a text to show with it */
export function fourthOf({ fourthStar }: Champion): FourthStar | undefined {
  const { stats, ability } = fourthStar ?? {};
  const isKnown = stats?.health || stats?.attackDamage || ability?.markup;
  return isKnown ? fourthStar : undefined;
}

/** how many stars a champion's page offers */
export const mostStars = (champion: Champion) => (fourthOf(champion) ? WITH_FOURTH : MOST_STARS);

/** a list offers the fourth star when nobody in it is without the numbers for it. Some have no health at all */
export function mostStarsOfAll(champions: Champion[]) {
  const fighters = champions.filter(({ stats }) => stats.health);
  const isForAll =
    fighters.length > 0 && fighters.every(({ fourthStar }) => fourthStar?.stats.health);
  return isForAll ? WITH_FOURTH : MOST_STARS;
}

/** a number for each of the three stars, and that of the fourth behind them; null where the files do not say it */
function withFourth<N extends number | null>(list: N[], fourth: N): N[] {
  const last = list.at(-1);
  if (last === undefined) {
    return list;
  }
  return [...Array.from({ length: MOST_STARS }, (_, star) => list[star] ?? last), fourth];
}

const NUMBER = /<number\b([^>]*)>([^<]*)<\/number>/g;
const PLAIN = /-?\d+(?:\.\d+)?/;

/** "280/330/400" and "470" are "280/330/400/470"; undefined for two that say something else around it */
function joined(three: string, fourth: string) {
  if (three === fourth) {
    return three;
  }
  const list = ranksIn(three, MOST_STARS);
  const alike = PLAIN.exec(three);
  const [before, numbers, after] = list
    ? [list.before, list.numbers, list.after]
    : [
        three.slice(0, alike?.index),
        Array.from({ length: MOST_STARS }, () => alike?.[0] ?? ""),
        three.slice((alike?.index ?? 0) + (alike?.[0].length ?? 0)),
      ];
  const number = fourth.slice(before.length, after ? -after.length : undefined);
  const isSame = `${before}${number}${after}` === fourth && PLAIN.exec(number)?.[0] === number;
  return isSame ? `${before}${[...numbers, number].join("/")}${after}` : undefined;
}

/** the text with the numbers of all four stars, when it is the same one with other numbers */
function joinedText(three: string, fourth: string) {
  const numbers = [...fourth.matchAll(NUMBER)].map(([, , number]) => number);
  const isSame = three.replace(NUMBER, "<$1>") === fourth.replace(NUMBER, "<$1>");
  if (!isSame) {
    return undefined;
  }
  let at = 0;
  let isWhole = true;
  const text = three.replace(NUMBER, (_, attributes: string, number: string) => {
    const list = joined(number, numbers[at++]);
    isWhole &&= list !== undefined;
    return `<number${attributes}>${list}</number>`;
  });
  return isWhole ? text : undefined;
}

/** a champion whose lists have four numbers. Without a fourth star it is the same one */
export function withFourStars(champion: Champion, stars: number): Champion {
  const fourth = fourthOf(champion);
  if (!fourth) {
    return champion;
  }
  const { stats, ability } = champion;
  const { markup } = fourth.ability;
  const values = Object.entries(ability.values).map(([name, list]) => {
    const [number] = fourth.ability.values[name] ?? [];
    return [name, number === undefined ? list : withFourth(list, number)];
  });
  return {
    ...champion,
    stats: {
      ...stats,
      health: stats.health && withFourth(stats.health, fourth.stats.health),
      attackDamage: withFourth(stats.attackDamage, fourth.stats.attackDamage),
    },
    ability: {
      ...ability,
      // another text with four stars than with three shows as it is
      markup:
        (markup && (joinedText(ability.markup, markup) ?? (stars === WITH_FOURTH && markup))) ||
        ability.markup,
      values: Object.fromEntries(values),
    },
  };
}

/** a way to the fourth star, and the page of what takes a champion there */
export interface NamedWay {
  to: { kind: ListKind; key: string };
  /** how many of the trait it takes */
  units?: number;
  description: string;
}

/** the ways that champions have, each once */
export function waysOf(champions: Champion[]): NamedWay[] {
  const ways = champions.flatMap((champion) =>
    (fourthOf(champion)?.how ?? []).flatMap(({ units, description, ...way }) =>
      LIST_KINDS.flatMap((kind) => {
        const key = kind === "champions" ? undefined : way[PARAMETERS[kind]];
        return key ? [{ to: { kind, key }, units, description }] : [];
      }),
    ),
  );
  return [
    ...new Map(ways.map((way) => [`${way.to.kind}/${way.to.key}/${way.units}`, way])).values(),
  ];
}
