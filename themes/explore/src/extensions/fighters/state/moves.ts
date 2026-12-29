// A fighter's moves and videos in the order of the page.
import type { Fighter, Move, MoveVideo } from "./files.ts";

/** the headings of the moves; the last one is for those of which the files do not say the kind */
export const MOVE_GROUPS = [
  "normals",
  "specials",
  "supers",
  "ultimate",
  "assists",
  "others",
] as const;

export type MoveGroupId = (typeof MOVE_GROUPS)[number];

const GROUP_OF: Record<NonNullable<Move["kind"]>, MoveGroupId> = {
  normal: "normals",
  special: "specials",
  super: "supers",
  ultimate: "ultimate",
  assist: "assists",
  superAssist: "assists",
};

/** the moves under their headings, without the headings that have none */
export const moveGroups = ({ moves }: Fighter) =>
  MOVE_GROUPS.map((id) => ({
    id,
    moves: moves.filter(({ kind }) => (kind ? GROUP_OF[kind] : "others") === id),
  })).filter((group) => group.moves.length > 0);

/** the heading a video would be under: its buttons say it */
function groupOfInput(input: string | null): MoveGroupId {
  if (input === null) {
    return "others";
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
  return /S[12]/.test(input) ? "specials" : "normals";
}

const BUTTONS = ["L", "M", "H", "S1", "S2", "T"];

/** the first button of all, 0 without one */
const firstButton = (input: string | null) =>
  BUTTONS.findIndex((button) => new RegExp(`\\b${button}\\b`).test(input ?? "")) + 1;

/** the normals come first, as in the game; then by button, on the ground before in the air */
export function videosInOrder({ videos }: Fighter): MoveVideo[] {
  const placeOf = ({ input }: MoveVideo) => [
    MOVE_GROUPS.indexOf(groupOfInput(input)),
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
