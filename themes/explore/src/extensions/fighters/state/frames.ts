// The frame data of a fighter, cdragon/frames/<fighter>.json below a version of the game: when each attack hits, for how
// much, and who can act first after it. Its table has a row for each attack of which the file has numbers.
import { signal } from "@preact/signals";
import { onceByName } from "../../../lib/once-each.ts";
import { askService } from "../../../lib/service.ts";
import { placeIn } from "../../../lib/words.ts";
import type { Fighter, Move } from "./files.ts";
import { groupOf, MOVE_GROUPS, moveGroups } from "./moves.ts";

/** the first and the last frame in which it can hit */
type Span = [first: number, last: number];

export interface Attack {
  /** the makers' name of its script: "atk_bsc_std_a3_release_charged" */
  id: string;
  /** the id of its move, null for most normals */
  move: string | null;
  /** its buttons as players write them: "5H" */
  notation: string | null;
  /** the first active frame, null when it hits nobody */
  startup: number | null;
  active: Span[];
  recovery: number | null;
  /** who can act first: above 0 it is the fighter */
  onBlock: number | null;
  onHit: number | null;
  /** it begins inside another attack, so its frames do not count from the press of a button */
  isFollowUp: boolean;
  hits: { first: number; damage: number | null }[];
}

/** an attack in the table */
export interface FrameRow {
  attack: Attack;
  move?: Move;
  /** the makers' words that tell it from the others of the same move and buttons: ["lvl2"] */
  words: string[];
}

/** whether a version has a file for the fighter: older ones do not */
export const hasFrames = ({ moves }: Fighter) => moves.some(({ frames = [] }) => frames.length > 0);

/** the attacks of the fighters whose page was opened, by id; none where the file does not come */
export function createFrames(version: string, ended: AbortSignal) {
  const attacks = signal<ReadonlyMap<string, Attack[]>>(new Map());
  const wantFrames = onceByName(async (id) => {
    const url = `/${version}/cdragon/frames/${id}.json`;
    const file = await askService<{ attacks: Attack[] }>(url, ended).catch(() => undefined);
    attacks.value = new Map([...attacks.peek(), [id, file?.attacks ?? []]]);
  });
  return { attacks, wantFrames };
}

/** the normals in the order of the game, the others in the order of the fighter's moves */
export function frameRows(fighter: Fighter, attacks: Attack[]): FrameRow[] {
  const moves = moveGroups(fighter).flatMap((group) => group.moves);
  const groups = new Map<string, FrameRow[]>();
  for (const attack of attacks) {
    const isTold = attack.hits.length > 0 && (attack.notation ?? attack.move) !== null;
    if (isTold) {
      const alike = `${attack.notation} ${attack.move}`;
      const move = moves.find(({ id }) => id === attack.move);
      groups.set(alike, [...(groups.get(alike) ?? []), { attack, move, words: [] }]);
    }
  }
  return [...groups.values()]
    .map((rows) => ({ rows: toldApart(rows), place: placeOf(rows[0], moves) }))
    .sort((one, other) => compared(one.place, other.place))
    .flatMap(({ rows }) => rows);
}

/** the attacks of the same move and buttons, without those that say the same once more */
function toldApart(rows: FrameRow[]) {
  const said = rows.map(({ attack: { id, move, notation, ...numbers } }) =>
    JSON.stringify(numbers),
  );
  const different = rows.filter((_, place) => said.indexOf(said[place]) === place);
  const ids = different.map(({ attack }) => attack.id.split("_"));
  return different.map((row, place) => ({
    ...row,
    words: ids[place].filter((word) => !ids.every((id) => id.includes(word))),
  }));
}

/** a way to press them; what is not here comes after it */
const GROUPS: [group: string, buttons: RegExp][] = [
  ["ultimate", /Ultimate/],
  ["supers", /Super/],
  ["assists", /\dT/],
  ["specials", /S\d/],
];

const DIRECTIONS = ["5", "2"];
const BUTTONS = ["L", "M", "H"];

/** numbers of which the first that differs decides */
function placeOf({ attack: { notation }, move }: FrameRow, moves: Move[]) {
  const buttons = notation ?? "";
  const byButtons = GROUPS.find(([, pattern]) => pattern.test(buttons))?.[0] ?? "normals";
  const group = notation === null && move ? groupOf(move) : byButtons;
  const ofMove = move ? moves.indexOf(move) : moves.length;
  const [direction] = buttons.replace(/^\w+ |^j\.|^66/g, "").match(/\d/) ?? DIRECTIONS;
  return [
    placeIn(MOVE_GROUPS, group),
    group === "normals" ? 0 : ofMove,
    // throws
    buttons.includes("(") ? 1 : 0,
    buttons.includes("j.") ? 1 : 0,
    buttons.includes("66") ? 1 : 0,
    placeIn(DIRECTIONS, direction),
    Number(direction),
    placeIn(BUTTONS, buttons.match(/[A-Z]/)?.[0] ?? ""),
    buttons.length,
  ];
}

function compared(one: number[], other: number[]) {
  const at = one.findIndex((value, place) => value !== other[place]);
  return at < 0 ? 0 : one[at] - other[at];
}

/** more than these are not written out */
const MOST_PARTS = 4;

/** for how many frames it can hit, with those in between in brackets: "2 (4) 2" */
export function activeText({ active }: Attack) {
  const lengths = active.map(([first, last]) => last - first + 1);
  if (active.length > MOST_PARTS) {
    return `${lengths[0]} … ${lengths.at(-1)}`;
  }
  return lengths
    .map((length, place) =>
      place > 0 ? `(${active[place][0] - active[place - 1][1] - 1}) ${length}` : `${length}`,
    )
    .join(" ");
}

/** what it takes each time that it can hit; several when it depends on when or with what it hits. Empty when the file
 *  does not know all of it, and what takes nothing is not in it */
export function damagesOf({ active, hits }: Attack): number[][] {
  if (hits.some(({ damage }) => damage === null)) {
    return [];
  }
  const spans: Span[] = active.length > 0 ? active : [[0, Number.POSITIVE_INFINITY]];
  return spans
    .map(([first, last]) => hits.filter((hit) => hit.first >= first && hit.first <= last))
    .map((its) => [...new Set(its.flatMap(({ damage }) => damage || []))])
    .filter((values) => values.length > 0);
}

/** "40 × 2", "30 + 50", "60 / 50" */
export function damageText(damages: number[][]) {
  const parts = damages.map((values) => values.join(" / "));
  if (parts.length > 1 && new Set(parts).size === 1) {
    return `${parts[0]} × ${parts.length}`;
  }
  const all = damages.flat();
  return all.length > MOST_PARTS ? `${Math.min(...all)}–${Math.max(...all)}` : parts.join(" + ");
}

/** the most that all of it takes together, to sort by */
export const mostDamage = (damages: number[][]) =>
  damages.reduce((sum, values) => sum + Math.max(...values), 0);
