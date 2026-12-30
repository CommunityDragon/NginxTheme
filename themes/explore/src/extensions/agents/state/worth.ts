// Whether a changed number is better or worse for the player who has the agent or the weapon. Only where that is
// certain: a fuse, a zoom or a pause between two pulses can be good or bad, and says nothing here.
import type { ChangedValue, DamageRange, NumberChange } from "./number-files.ts";

export type Worth = "better" | "worse";

/** the more of it, the better */
const MORE = new Set(
  `charges free magazine reserve speed fireRate fireRateMost pellets damageFromBehind burst.fireRate
  duration deadDuration lingerDuration trailDuration orbDuration useTime damagedWithin timeOutside fuelDuration
  reach mapReach leash radius innerRadius detectRadius smallRadius length width slowSpeed
  damage headDamage legDamage minDamage fullDamageUntil leastDamageFrom smallDamage smallMinDamage damagePerSecond
  damagePerMetre decay decayPerSecond vulnerable vulnerableDuration
  concussDuration blindDuration lobBlindDuration nearsightDuration deafenDuration suppressDuration detainDuration
  holdDuration liftDuration jamDuration revealDuration slow slowDuration
  heal selfHeal healPerSecond healPerPulse overheal overhealDuration haste hasteDuration fireRateBonus reloadBonus
  drawBonus recoveryBonus health fortifiedHealth pieceHealth fortifiedPieceHealth downedHealth downedDuration
  burstShots burstFireRate rounds bolts knives shots pulses explosions smallOnes pieces dashes bounces
  seekers`.split(/\s+/),
);

/** the less of it, the better */
const LESS = new Set(
  `price cooldown kills points equip quickEquip reload reloadNotEmpty reloadStart reloadShell fireRateMostAfter
  burst.pause spread.standing spread.crouching spread.crouchWalking spread.walking spread.running spread.jumping
  windup armTime teleportTime travelTime reviveTime reuseCooldown dartCooldown reclaimCooldown destroyCooldown
  pickUpTime refuelTime healDelay fortifyDelay burstPause`.split(/\s+/),
);

const WALLS = ["low", "medium", "high"];

/** "better" for more, "worse" for less */
function worthOfMore(difference: number): Worth | undefined {
  if (difference === 0) {
    return undefined;
  }
  return difference > 0 ? "better" : "worse";
}

export function worthOf({ key, from, to }: Pick<NumberChange, "key" | "from" | "to">) {
  if (key === "wallPenetration") {
    return worthOfMore(placeAmongWalls(to) - placeAmongWalls(from));
  }
  if (typeof from !== "number" || typeof to !== "number") {
    return undefined;
  }
  if (MORE.has(key)) {
    return worthOfMore(to - from);
  }
  return LESS.has(key) ? worthOfMore(from - to) : undefined;
}

const placeAmongWalls = (value: ChangedValue) => WALLS.indexOf(String(value));

/** of the damage to head, body and legs: undefined when one is more and another one less */
export function worthOfDamage(from: DamageRange, to: DamageRange): Worth | undefined {
  const differences = [to.head - from.head, to.body - from.body, to.legs - from.legs];
  if (differences.every((difference) => difference >= 0)) {
    return worthOfMore(Math.max(...differences));
  }
  return differences.every((difference) => difference <= 0) ? "worse" : undefined;
}
