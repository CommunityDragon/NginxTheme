// Turns the game's names for its events into something to read: the moment they belong to (a group on
// the page) and a title. "Kill3DYasuo" is in the group of takedowns as "Yasuo", and "AhriQ_cast3D" is
// in the group of abilities as "Q · cast". The names themselves are English in every language.
import type { SoundEvent } from "./service";

/** the groups, in the order of the page; "any" is for sounds that are no champion's */
export const MOMENTS = [
  "move",
  "attack",
  "ability",
  "meet",
  "kill",
  "emote",
  "life",
  "item",
  "team",
  "any",
  "other",
] as const;

export type Moment = (typeof MOMENTS)[number];

/** how the names of a moment's events start; the first that fits counts */
const STARTS: [RegExp, Moment][] = [
  [/^(?:first)?move|^idle|^run|^homeguard/i, "move"],
  [/^attack|^(?:basic|crit)\w*attack/i, "attack"],
  [/^firstencounter|^nearby|^unique/i, "meet"],
  [/^kill|^assist|^ace/i, "kill"],
  [/^(?:joke|taunt|laugh|dance)/i, "emote"],
  [/^(?:death|respawn|recall|levelup|lowhealth|revive)/i, "life"],
  [/^(?:buyitem|useitem|shop|item)/i, "item"],
  [/^(?:chat|ping|rallyteam|receive)/i, "team"],
  [/^spell|^passive|^[pqwer](?![a-z])/i, "ability"],
];

/** groups in which every event has the same first word, so the title leaves it out */
const ONE_KIND = /^(?:firstencounter|kill|attack|move)(?=[23]d)/i;

/** an event with what the page says about it */
export interface NamedEvent extends SoundEvent {
  moment: Moment;
  title: string;
}

/** how names are written: a champion's by its key, and "General" and "skin 14" in the page's words */
export interface Names {
  champion: (key: string) => string | undefined;
  general: string;
  skin: (number: number) => string;
}

/** the event as the page shows it; `champion` is whose event it is ("ahri") */
export function named(event: SoundEvent, champion: string, names: Names): NamedEvent {
  const { label } = event;
  const isOwn = label.toLowerCase().startsWith(champion);
  const own = isOwn ? label.slice(champion.length) : label;
  const moment =
    event.name === ""
      ? "other"
      : (STARTS.find(([start]) => start.test(own))?.[1] ?? fallback(isOwn));
  return { ...event, moment, title: event.name === "" ? names.general : titleOf(own, names) };
}

/** old announcers have words glued together: "Killminionpurple" is "Kill Minion Purple Team" */
const GLUED_VICTIM = /(?<=kill)(?:minion|turret)/i;

const GLUED_TEAM =
  /(?<=kill|die|respawn|soon|attack|hero|here|ace|blood|dragon|worm|minion|turret|surrender|victory|\d)(?:blue|purple|red)(?=_|$)/gi;

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** an event of an announcer, of music and so on, as the page shows it: "OnAce" is "Ace". `bank` is the
 *  name of the bank it is in, which a bank's only event repeats: "Pet_Umbra_laugh" of "Pet_Umbra_SFX" */
export function namedShared(event: SoundEvent, bank: string, names: Names): NamedEvent {
  if (event.name === "") {
    return { ...event, moment: "other", title: names.general };
  }
  const inBank = bank.toLowerCase().split("_");
  const parts = event.label.split("_");
  const own = parts.findIndex((part, index) => part.toLowerCase() !== inBank[index]);
  const title = titleOf(
    parts
      .slice(own)
      .join("_")
      .replace(/^On(?=[A-Z])/, "")
      .replace(GLUED_VICTIM, (victim) => ` ${capital(victim)}`)
      .replace(GLUED_TEAM, (team) => ` ${capital(team)} Team`),
    names,
  );
  return { ...event, moment: "any", title: capital(title) };
}

/** without the events that have exactly the recordings of one before them: the game has two names for
 *  many abilities. The filter still finds the other name */
export function withoutTwins(events: NamedEvent[]): NamedEvent[] {
  const byRecordings = new Map<string, NamedEvent>();
  for (const event of events) {
    const recordings = event.sounds.map(({ id }) => id).sort((a, b) => a - b);
    const key = `${event.moment}/${recordings}`;
    const first = byRecordings.get(key);
    byRecordings.set(key, first ? { ...first, label: `${first.label} ${event.label}` } : event);
  }
  return [...byRecordings.values()];
}

/** the order of the keys on the ability bar, P for the passive */
const KEYS = "PQWER";

/** abilities by their key, then everything else as the game has it */
export function inOrder(events: NamedEvent[]): NamedEvent[] {
  const placeOf = ({ title, moment }: NamedEvent) => {
    const key = /^(?:Spell · )?(P(?=assive)|[PQWER](?![a-z]))/.exec(title)?.[1];
    return moment === "ability" && key ? KEYS.indexOf(key) : KEYS.length;
  };
  return [...events].sort((a, b) => placeOf(a) - placeOf(b));
}

/** an event named after the champion is about an ability of theirs */
const fallback = (isOwn: boolean): Moment => (isOwn ? "ability" : "other");

function titleOf(own: string, names: Names) {
  const parts = own
    .replace(ONE_KIND, "")
    .split("_")
    .flatMap((part) => describe(part, names));
  return parts.filter(Boolean).join(" · ") || names.general;
}

/** a part of a name: what happens, then to whom ("cast3DAmumu"). 2D and 3D only say how it sounds */
function describe(part: string, names: Names): string[] {
  const [, action, target] = /^(.*?)(?:[2345][Dd])(.*)$/.exec(part) ?? [undefined, part, ""];
  return [spaced(action), /^general$/i.test(target) ? "" : whom(target, names)];
}

/** "YasuoSkin18" is a champion's skin, "Yasuo" a champion and "StarGuardian" words */
function whom(target: string, names: Names) {
  const [, key, skin] = /^(.*?)(?:Skin(\d+))?$/i.exec(target) ?? [];
  const name = names.champion((key ?? "").toLowerCase()) ?? spaced(key ?? "");
  return skin ? `${name}, ${names.skin(Number(skin))}` : name;
}

/** "RRecastMissile" is "R Recast Missile" */
export const spaced = (words: string) =>
  words
    .replace(/([a-z])([A-Z\d])/g, "$1 $2")
    .replace(/([A-Z\d])([A-Z][a-z])/g, "$1 $2")
    .trim();
