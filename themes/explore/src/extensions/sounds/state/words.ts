// The makers' names of sounds as words, for what the games have no other name for. They are English in every
// language.

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** the buttons of 2XKO's moves are written in capitals */
const BUTTON = /^(?:[as]\d|s1s2)$/;

/** what the makers write short */
const SHORT: Record<string, string> = {
  crc: "crouching",
  dmg: "damage",
  fwd: "forward",
  lvl1: "level 1",
  lvl2: "level 2",
  lvl3: "level 3",
  med: "medium",
  mvp: "MVP",
  proj: "projectile",
  std: "standing",
  superassist: "super assist",
};

/** "last-of-half" is "Last of half", "s1_crc_air" is "S1 crouching air" */
export const asWords = (name: string) =>
  capital(
    name
      .split(/[_\-\s]+/)
      .filter(Boolean)
      .map((word) => SHORT[word] ?? (BUTTON.test(word) ? word.toUpperCase() : word))
      .join(" "),
  );

/** the number of a recording at the end of its name; "a1" is a button */
export const withoutNumber = (name: string) => name.replace(/(?:_|(?<=[a-z]{2}))\d{1,3}$/, "");

/** the words that Teamfight Tactics writes without spaces, the longer ones first */
const GLUED = [
  "rearrange units",
  "start game message",
  "planning phase start",
  "first activate",
  "arena transforms",
  "match countdown",
  "enemy elimination",
  "enemy eliminated",
  "elimination",
  "prismatic trait",
  "monster pvp",
  "loss streak",
  "win streak",
  "round start",
  "round victory",
  "rank up",
  "end game",
  "game start",
  "basic attack",
  "buy unit",
  "fight start",
  "fight loss",
  "fight win",
  "level up",
  "health pool",
  "overtime",
  "active",
  "celebrate",
  "standard",
  "greeting",
  "ultimate",
  "spell",
  "purchase",
  "damage",
  "effort",
  "general",
  "victory",
  "attack",
  "defeat",
  "response",
  "respawn",
  "recall",
  "choose",
  "upgrade",
  "match",
  "merge",
  "multi",
  "trait",
  "first",
  "ready",
  "penta",
  "start",
  "stun",
  "gold",
  "high",
  "idle",
  "taunt",
  "laugh",
  "dance",
  "melee",
  "death",
  "kill",
  "cast",
  "hurt",
  "joke",
  "loop",
  "long",
  "loss",
  "move",
  "star",
  "alt",
  "end",
  "hit",
  "low",
  "max",
  "win",
  "on",
].map((words) => ({ words, glued: words.replaceAll(" ", "") }));

/** the first of the known words that a text begins with */
const knownStart = (text: string) => GLUED.find(({ glued }) => text.startsWith(glued));

/** "matchenemyelimination" is "match enemy elimination"; a word that is not known stays as it is with what
 *  follows */
export function unglued(text: string): string {
  const known = knownStart(text);
  if (known) {
    return `${known.words} ${unglued(text.slice(known.glued.length))}`.trim();
  }
  const [number] = /^\d+/.exec(text) ?? [""];
  return number ? `${number} ${unglued(text.slice(number.length))}`.trim() : text;
}
