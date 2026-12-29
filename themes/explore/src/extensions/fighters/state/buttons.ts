// The buttons of a move, as the files write them: "down+forward+H" pressed together, "S1 > S1" one after the
// other, "air S2" and "hold S1" with a word in front.

const DIRECTIONS = ["up", "down", "forward", "back"];

/** what is drawn: a button of the makers, a direction, or a word */
export interface Key {
  look: "button" | "direction" | "word";
  /** "S1", "down-forward", "air" */
  id: string;
}

/** what is pressed at the same time; two directions are the one between them */
function keysOf(together: string): Key[] {
  const parts = together.split("+");
  const direction = parts.filter((part) => DIRECTIONS.includes(part)).join("-");
  const others = parts.filter((part) => !DIRECTIONS.includes(part));
  return [
    ...(direction ? [{ look: "direction", id: direction } as const] : []),
    ...others.map((id): Key => ({ look: /^[A-Z]/.test(id) ? "button" : "word", id })),
  ];
}

/** one step after the other */
export const stepsOf = (input: string): Key[][] =>
  input.split(" > ").map((step) => step.split(" ").flatMap(keysOf));
