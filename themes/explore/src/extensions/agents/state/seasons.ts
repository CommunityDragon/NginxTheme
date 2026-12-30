// The seasons with their acts: how they are called, which one it is today, and what belongs to an act.
import type { Dates, GameEvent, Pass, Season } from "./files.ts";

/** as the game writes it since Episode 8: "V26 // ACT VI" */
const BETWEEN = " // ";

/** the files have only "ACT I" of the older acts: with its season it is a name */
export function withFullNames(seasons: Season[]): Season[] {
  const byId = new Map(seasons.map((season) => [season.id, season]));
  return seasons.map((season) => {
    const { type, name, title, parent } = season;
    if (type === "act") {
      const of = byId.get(parent ?? "")?.name;
      return { ...season, name: title || (of ? of + BETWEEN + name : name) };
    }
    return { ...season, name: title ? name + BETWEEN + title : name };
  });
}

/** those that are played: the acts, and the closed beta, which had none */
export const isPlayed = ({ ranked }: Season) => ranked !== null;

const timeOf = (day: string) => Date.parse(day);

export const isPlanned = ({ start }: Dates, now = Date.now()) => timeOf(start) > now;

export const isNow = (dates: Dates, now = Date.now()) =>
  !isPlanned(dates, now) && now < timeOf(dates.end);

/** the newest first, from the one of today; what is planned comes after all others, the next one first */
export const placeInTime = (dates: Dates, now = Date.now()) =>
  isPlanned(dates, now) ? timeOf(dates.start) : -timeOf(dates.start);

/** the acts of a year */
export interface Year {
  year: number;
  /** the newest first */
  acts: Season[];
  /** the next one first */
  planned: Season[];
}

/** the years that have acts, the last one first */
export function yearsOf(acts: Season[], now = Date.now()): Year[] {
  const years = new Map<number, Year>();
  for (const act of [...acts].sort((a, b) => timeOf(a.start) - timeOf(b.start))) {
    const year = new Date(act.start).getUTCFullYear();
    const { acts: before, planned } = years.get(year) ?? { acts: [], planned: [] };
    years.set(
      year,
      isPlanned(act, now)
        ? { year, acts: before, planned: [...planned, act] }
        : { year, acts: [act, ...before], planned },
    );
  }
  return [...years.values()].reverse();
}

/** what started in an act */
export const eventsIn = ({ start, end }: Dates, events: GameEvent[]) =>
  events.filter(
    (event) => timeOf(event.start) >= timeOf(start) && timeOf(event.start) < timeOf(end),
  );

/** the act that an event started in */
export const actOf = (event: Dates, seasons: Season[]) =>
  seasons.find((season) => isPlayed(season) && isNow(season, timeOf(event.start)));

/** the passes that belong to an act, an event or an agent */
export const passesOf = (passes: Pass[], kind: NonNullable<Pass["of"]>["kind"], id: string) =>
  passes.filter(({ of }) => of?.kind === kind && of.id === id);
