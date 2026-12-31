// The weekly missions of VALORANT: every week of an act brings a few, and they stay until the act ends.
import type { Dates, Season } from "./files.ts";
import { isNow, isPlanned, isPlayed, placeInTime } from "./seasons.ts";

/** cdragon/missions/<language>.json has those of the days, for beginners and of the tutorial, too */
export interface Mission {
  id: string;
  name: string;
  type: string | null;
  xp: number | null;
  /** the week that brings it; `end` is that of the act. None for what is there at any time */
  start: string | null;
  end: string | null;
  /** how much of it there is to do */
  goals: { id: string; amount: number }[];
}

export interface Week extends Dates {
  missions: Mission[];
}

const isIn = (start: string, act: Dates) => start >= act.start && start < act.end;

/** the weeks of an act, the first one first. Each lasts until the next one starts */
export function weeksOf(missions: Mission[], act: Dates): Week[] {
  const weeks = new Map<string, Mission[]>();
  for (const mission of missions) {
    if (mission.type === "weekly" && mission.start && isIn(mission.start, act)) {
      weeks.set(mission.start, [...(weeks.get(mission.start) ?? []), mission]);
    }
  }
  const starts = [...weeks.keys()].sort();
  return starts.map((start, place) => ({
    start,
    end: starts[place + 1] ?? act.end,
    missions: weeks.get(start) ?? [],
  }));
}

/** the act of today. A version that is too old to know it has its last one */
export const lastActWith = (missions: Mission[], seasons: Season[], now = Date.now()) =>
  seasons
    .filter((season) => isPlayed(season) && !isPlanned(season, now))
    .sort((a, b) => placeInTime(a, now) - placeInTime(b, now))
    .find((act) => weeksOf(missions, act).length > 0);

/** the week of today, those after it with the next one first, and those before it with the last one first */
export function weeksAround(weeks: Week[], now = Date.now()) {
  return {
    current: weeks.filter((week) => isNow(week, now)),
    next: weeks.filter((week) => isPlanned(week, now)),
    earlier: weeks.filter((week) => !isNow(week, now) && !isPlanned(week, now)).reverse(),
  };
}
