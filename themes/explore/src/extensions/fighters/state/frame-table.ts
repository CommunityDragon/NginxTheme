// The table of a fighter's frame data: its rows, what its numbers are called, and how they are written.
import type { Translate } from "../../../lib/dict.ts";
import { NO_NUMBER, type NumberColumn, type TableThing } from "../../../lib/number-table.ts";
import { ownText, spelledOut } from "../../../lib/words.ts";
import {
  type Attack,
  activeText,
  damagesOf,
  damageText,
  type FrameRow,
  mostDamage,
} from "./frames.ts";

/** an attack in the table */
export interface FrameThing extends TableThing {
  attack: Attack;
  /** its place in the order of the game */
  place: number;
  /** its move, and which part of it this is; "" for most normals */
  move: string;
}

export const thingOf = (t: Translate, { attack, move, words }: FrameRow, place: number) => ({
  key: attack.id,
  name: attack.notation ?? NO_NUMBER,
  attack,
  place,
  move: [move?.name, ...partsOf(t, words)].filter(Boolean).join(" · "),
});

/** the makers' words that only they need */
const FOR_THE_MAKERS = ["generic", "release", "temp"];
const LEVEL = /^lvl(\d+)$/;

/** the words of the page where it has them, else those of the makers: "Level 2", "Throw down" */
function partsOf(t: Translate, words: string[]) {
  const parts: string[] = [];
  let theirs: string[] = [];
  for (const word of words.filter((one) => !FOR_THE_MAKERS.includes(one))) {
    const level = word.match(LEVEL)?.[1];
    const ours = level
      ? t("frame_level", { n: Number(level) })
      : (ownText(t, `frame_${word}`) ?? ownText(t, `key_${word}`));
    if (ours) {
      parts.push(...spelled(theirs), ours);
      theirs = [];
    } else {
      theirs.push(word);
    }
  }
  return [...parts, ...spelled(theirs)];
}

const spelled = (words: string[]) => (words.length > 0 ? [spelledOut(words.join(" "))] : []);

/** the fighter can act first with a plus */
const advantage = (frames: number) =>
  frames > 0 ? `+${frames}` : String(frames).replace("-", "−");

/** the numbers in the page's language; the moves are in the order of the game */
export function frameColumns(t: Translate): NumberColumn<FrameThing>[] {
  return [
    {
      id: "move",
      name: t("move"),
      letters: 26,
      isLessBetter: true,
      read: ({ place }) => place,
      write: (_, thing) => (thing ? thing.move || NO_NUMBER : ""),
    },
    {
      id: "damage",
      name: t("damage"),
      letters: 11,
      read: ({ attack }) => mostDamage(damagesOf(attack)) || null,
      write: (value, thing) => (thing ? damageText(damagesOf(thing.attack)) : String(value)),
    },
    {
      id: "startup",
      name: t("startup"),
      isLessBetter: true,
      read: ({ attack }) => attack.startup,
      write: (value, thing) => (thing?.attack.isFollowUp ? `${value}*` : String(value)),
    },
    {
      id: "active",
      name: t("active"),
      letters: 13,
      read: ({ attack }) =>
        attack.active.reduce((sum, [first, last]) => sum + last - first + 1, 0) || null,
      write: (value, thing) => (thing ? activeText(thing.attack) : String(value)),
    },
    {
      id: "recovery",
      name: t("recovery"),
      isLessBetter: true,
      read: ({ attack }) => attack.recovery,
      write: String,
    },
    { id: "onBlock", name: t("onBlock"), read: ({ attack }) => attack.onBlock, write: advantage },
    { id: "onHit", name: t("onHit"), read: ({ attack }) => attack.onHit, write: advantage },
  ];
}
