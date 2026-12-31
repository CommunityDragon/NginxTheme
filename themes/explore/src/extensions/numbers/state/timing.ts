// How long an ability takes and how fast what it shoots flies. The files of a patch do not always say:
// what one of two patches does not know is no difference between them.
import type { Ability, Champion } from "./files";

export const TIMES = ["castTime", "channel", "missileSpeed"] as const;

/** a number, or one per rank */
type Timing = Record<(typeof TIMES)[number], number[] | undefined>;

/** the speeds of what an ability shoots, each once */
export const speedsOf = ({ missiles = [] }: Ability) => [
  ...new Set(missiles.flatMap(({ speed }) => speed ?? [])),
];

/** shorter than one step of the game: it happens at once */
export const isCast = (seconds = 0) => seconds >= 1 / 30;

/** slowest and fastest of everything an ability shoots; the same twice when it keeps its speed */
export function flightsOf({ missiles = [] }: Ability): [number, number][] {
  const flights = new Map<string, [number, number]>();

  for (const { speed, minSpeed = speed, maxSpeed = speed, acceleration = 0 } of missiles) {
    if (speed === undefined) {
      continue;
    }

    const slowest = acceleration < 0 ? Math.min(speed, minSpeed ?? speed) : speed;
    const fastest = acceleration > 0 ? Math.max(speed, maxSpeed ?? speed) : speed;
    flights.set(`${slowest} ${fastest}`, [slowest, fastest]);
  }

  return [...flights.values()];
}

/** from side to side; nothing when it shoots things of different widths, as some of them only carry a sound */
export function widthOf({ missiles = [] }: Ability) {
  const [half, ...others] = new Set(missiles.flatMap(({ width }) => width || []));
  return half === undefined || others.length > 0 ? undefined : half * 2;
}

/** what the files say; an ability that shoots several things at other speeds has no single one */
export function timingOf(ability: Ability): Timing {
  const { castTime, channel } = ability;
  const speeds = speedsOf(ability);
  return {
    castTime: castTime === undefined ? undefined : [castTime],
    channel,
    missileSpeed: speeds.length === 1 ? speeds : undefined,
  };
}

export const ATTACK_TIMES = ["windup", "attackMissileSpeed"] as const;

/** the same for a champion's basic attack */
export function attackTimingOf({
  attack,
}: Pick<Champion, "attack">): Record<(typeof ATTACK_TIMES)[number], number | undefined> {
  return { windup: attack?.castTime, attackMissileSpeed: attack?.missileSpeed };
}
