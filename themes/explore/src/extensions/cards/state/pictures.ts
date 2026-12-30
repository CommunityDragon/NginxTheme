// The forms of the game's pictures. Cards that stand on the board have a wide one; what is played from the
// hand has a round one, and so do powers and most relics.
import type { ListedCard } from "./files.ts";

const ROUND = ["spell", "ability", "equipment", "trap"];

/** a wide place shows a round picture well, but a round one cuts off a wide picture: so a type that came later is
 *  not round */
export const hasRoundPicture = ({ type }: ListedCard) => ROUND.includes(type ?? "");

/** round in a square, as the game has it for a power; the other icons fill their square */
export const isRoundIcon = (path: string | null) => path?.includes("/illustrations/") ?? false;
