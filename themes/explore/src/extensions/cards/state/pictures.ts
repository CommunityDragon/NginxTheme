// The forms of the game's pictures. Cards that stand on the board have a wide one; what is played from the
// hand has a round one, and so do powers and most relics.
import type { Card } from "./files.ts";

const WIDE = ["unit", "landmark"];

export const hasRoundPicture = ({ type }: Card) => type !== null && !WIDE.includes(type);

/** round in a square, as the game has it for a power; the other icons fill their square */
export const isRoundIcon = (path: string | null) => path?.includes("/illustrations/") ?? false;
