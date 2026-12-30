// How many shots it takes to kill somebody and how long that is, worked out from the files: by distance, by the
// shield and by where they are hit. It is without a miss, and without what the gun does while it is reloaded.
import type { DamageRange, ShieldRule, WeaponButton } from "./number-files.ts";

/** who is hit */
export interface Target {
  health: number;
  /** none for somebody without one */
  shield?: Pick<ShieldRule, "amount" | "takes">;
}

/** where a hit lands. The knife knows no head or legs, but the back */
export interface HitPlace {
  id: "head" | "body" | "legs" | "front" | "behind";
  /** of a whole shot, with all of its pellets */
  damage: number;
}

const HUNDRED = 100;

/** what is left of someone after a computer has counted down to nothing */
const NOTHING = 1e-6;

/** a hit first uses up the shield, which takes only a part of it: the rest is off the health */
export function shotsToKill(damage: number, { health, shield }: Target) {
  if (damage <= 0) {
    return Number.POSITIVE_INFINITY;
  }
  const part = (shield?.takes ?? 0) / HUNDRED;
  let shieldLeft = shield?.amount ?? 0;
  let healthLeft = health;
  let shots = 0;
  while (healthLeft > NOTHING) {
    const taken = Math.min(shieldLeft, damage * part);
    shieldLeft -= taken;
    healthLeft -= damage - taken;
    shots += 1;
  }
  return shots;
}

/** seconds from the first of these shots to the last one; none for the knife, whose files do not say how fast
 *  it is. The Odin gets faster after three seconds, by when everybody it hits is dead */
export function secondsBetween({ fireRate, burst }: WeaponButton, shots: number) {
  const pauses = shots - 1;
  if (burst) {
    const bursts = Math.floor(pauses / burst.shots);
    const inside = pauses % burst.shots;
    return bursts * (burst.shots / burst.fireRate + burst.pause) + inside / burst.fireRate;
  }
  return fireRate ? pauses / fireRate : undefined;
}

/** whether the magazine does not have that many. A burst of the Classic is one shot of three bullets, a shell
 *  is one with all of its pellets */
export function hasToReload(
  { type, pellets }: WeaponButton,
  magazine: number | null,
  shots: number,
) {
  const bullets = type === "burst" ? (pellets ?? 1) : 1;
  return magazine !== null && shots * bullets > magazine;
}

/** what a shot from that distance does to each place, when all of it hits */
export function hitPlaces(
  { pellets, damageFromBehind }: WeaponButton,
  { head, body, legs }: DamageRange,
): HitPlace[] {
  if (damageFromBehind !== null) {
    return [
      { id: "front", damage: body },
      { id: "behind", damage: damageFromBehind },
    ];
  }
  const count = pellets ?? 1;
  return [
    { id: "head", damage: head * count },
    { id: "body", damage: body * count },
    { id: "legs", damage: legs * count },
  ];
}
