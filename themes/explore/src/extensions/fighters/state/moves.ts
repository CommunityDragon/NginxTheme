// A fighter's moves and videos in the order of the page.
import { inOrder, placeIn } from "../../../lib/words.ts";
import type { Fighter, Move, MoveVideo } from "./files.ts";

const OTHERS = "others";
/** the headings of the moves; the last one is for those of which the files do not say the kind, and a kind that
 *  is new has its own before it */
export const MOVE_GROUPS = ["normals", "specials", "supers", "ultimate", "assists"];

const GROUP_OF: Record<string, string> = {
  normal: "normals",
  special: "specials",
  super: "supers",
  ultimate: "ultimate",
  assist: "assists",
  superAssist: "assists",
};

export const groupOf = ({ kind }: Move) => (kind ? (GROUP_OF[kind] ?? kind) : OTHERS);

/** the moves under their headings, without the headings that have none */
export function moveGroups({ moves }: Fighter) {
  const ids = inOrder(MOVE_GROUPS, moves.map(groupOf)).filter((id) => id !== OTHERS);
  return [...ids, OTHERS]
    .map((id) => ({ id, moves: moves.filter((move) => groupOf(move) === id) }))
    .filter((group) => group.moves.length > 0);
}

/** the heading a video would be under: its buttons say it */
function groupOfInput(input: string | null) {
  if (input === null) {
    return OTHERS;
  }
  if (input.includes("S1+S2")) {
    return "ultimate";
  }
  if (input.includes("super")) {
    return "supers";
  }
  if (/\bT\b/.test(input)) {
    return "assists";
  }
  return /\bS\d/.test(input) ? "specials" : "normals";
}

const BUTTONS = ["L", "M", "H", "S1", "S2", "T"];

/** the first button of all, 0 without one; the makers write them in capitals */
function firstButton(input: string | null) {
  const pressed = input?.match(/\b[A-Z]\w*/g) ?? [];
  return pressed.length > 0 ? 1 + Math.min(...pressed.map((id) => placeIn(BUTTONS, id))) : 0;
}

/** the normals come first, as in the game; then by button, on the ground before in the air */
export function videosInOrder({ videos }: Fighter): MoveVideo[] {
  const placeOf = ({ input }: MoveVideo) => [
    placeIn(MOVE_GROUPS, groupOfInput(input)),
    input?.includes("air") ? 1 : 0,
    firstButton(input),
    input?.length ?? 0,
  ];
  return videos
    .map((video) => ({ video, place: placeOf(video) }))
    .sort((one, other) => {
      const at = one.place.findIndex((value, index) => value !== other.place[index]);
      return at < 0 ? 0 : one.place[at] - other.place[at];
    })
    .map(({ video }) => video);
}

/** whether the game's files keep the buttons of some moves to themselves */
export const hasUnknownButtons = ({ moves }: Fighter) => moves.some(({ input }) => input === null);
