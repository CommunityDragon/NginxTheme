// The numbers of a match in the files of VALORANT: what is in them for a weapon and an ability, the rules, which
// have a file of their own, and what every version changed, which only the newest one knows. They are the same in
// every language, but the names of the numbers are in English and Chinese only.

/** what a number is of; null for what is no number, such as how far a gun shoots through walls */
export type Unit =
  | "seconds"
  | "metres"
  | "metresPerSecond"
  | "degrees"
  | "damage"
  | "damagePerSecond"
  | "damagePerMetre"
  | "health"
  | "healthPerSecond"
  | "percent"
  | "shotsPerSecond"
  | "credits"
  | "times"
  | "count";

/** what a hit does between two distances in metres */
export interface DamageRange {
  from: number;
  /** null without an end */
  to: number | null;
  head: number;
  body: number;
  legs: number;
}

/** in degrees. The first two are of the first shot, all others are what moving adds to it */
export interface Spread {
  standing: number | null;
  crouching: number | null;
  crouchWalking: number | null;
  walking: number | null;
  running: number | null;
  jumping: number | null;
}

/** what a mouse button does */
export interface WeaponButton {
  /** only the right one has it */
  type?: "aim" | "burst" | "airBurst" | "hit";
  /** how much each step of aiming magnifies */
  zoom?: number[];
  /** while aiming, in metres per second */
  speed?: number | null;
  /** shots per second, with the pauses between bursts */
  fireRate: number | null;
  /** one that gets faster while it shoots, and after how many seconds */
  fireRateMost: number | null;
  fireRateMostAfter: number | null;
  burst?: { shots: number; fireRate: number; pause: number } | null;
  /** where a shell bursts: its distances count from there */
  burstDistance?: number | null;
  /** in one shot; the damage is that of one of them */
  pellets: number | null;
  damage: DamageRange[];
  damageFromBehind: number | null;
  spread: Spread | null;
}

/** null for what a weapon does not have */
export interface WeaponStats {
  magazine: number | null;
  reserve: number | null;
  /** in seconds, and so are all times: after another gun, and after the knife or an ability */
  equip: number | null;
  quickEquip: number | null;
  /** with an empty magazine */
  reload: number | null;
  reloadNotEmpty: number | null;
  /** of guns that are filled one by one */
  reloadStart: number | null;
  reloadShell: number | null;
  /** running with it, in metres per second */
  speed: number | null;
  automatic: boolean | null;
  wallPenetration: "low" | "medium" | "high" | null;
  primary: WeaponButton;
  secondary: WeaponButton | null;
}

export interface AbilityNumber {
  /** never renamed: "duration" */
  key: string;
  name: string;
  value: number;
  unit: Unit;
}

/** what an ability costs, how it comes back, and what it does */
export interface AbilityUse {
  /** of one charge; 0 when nobody buys it, null for an ultimate */
  price: number | null;
  charges: number | null;
  /** how many of them every round starts with */
  free: number | null;
  /** seconds until a used one is back */
  cooldown: number | null;
  /** or how many kills bring it back */
  kills: number | null;
  /** of an ultimate */
  points: number | null;
  numbers: AbilityNumber[];
}

export interface ShieldRule {
  id: string;
  price: number;
  amount: number;
  /** the percent of a hit that it takes, until it is used up */
  takes: number;
  /** of the one that fills up again */
  store?: number;
  refillAfter?: number;
  refillPerSecond?: number;
}

/** rules by their name: "win", "buyTime". Some have a number for each round or for each loss */
export type RuleValues = Record<string, number | number[]>;

/** what is different in another mode */
export interface ModeRules {
  id: string;
  rounds?: RuleValues;
  money?: RuleValues;
  ultimatePoints?: RuleValues;
}

/** cdragon/rules.json: those of a normal match, and of all other modes */
export interface Rules extends Required<Omit<ModeRules, "id">> {
  health: number;
  shields: ShieldRule[];
  speed: RuleValues;
  spike: RuleValues;
  modes: ModeRules[];
}

/** a number, a word, a list of steps, or the damage by distance; null where there was none */
export type ChangedValue = number | string | boolean | number[] | DamageRange[] | null;

export interface NumberChange {
  key: string;
  name: string;
  unit: Unit | null;
  from: ChangedValue;
  to: ChangedValue;
}

/** of a weapon: `mode` is the mouse button it is about, null for the weapon itself */
export interface WeaponChange extends NumberChange {
  mode: "primary" | "secondary" | null;
}

export interface AbilityChange extends NumberChange {
  ability: string;
}

/** `of` is the mode or the shield that it is about */
export interface RuleChange extends NumberChange {
  of: string | null;
}

export type AnyChange = NumberChange &
  Partial<Pick<WeaponChange, "mode">> & {
    ability?: string;
    of?: string | null;
  };

/** when something changed */
export interface ChangedIn {
  /** the first one with the new numbers */
  version: string;
  /** nobody could read those between these two, one of which brought it */
  between: [string, string] | null;
}

export interface Moment extends ChangedIn {
  changes: AnyChange[];
  /** what it was from then on; null when the version did not have it */
  data: object | null;
}

/** cdragon/history/weapons/<language>/<id>.json, the newest first. The last one is the first that is known */
export interface ThingHistory {
  first: string;
  versions: Moment[];
}

/** what a version did to an agent or a weapon */
export interface ChangedThing {
  id: string;
  name: string;
  what: "changed" | "new" | "gone";
  changes: AnyChange[];
}

export interface PatchNumbers extends ChangedIn {
  agents: ChangedThing[];
  weapons: ChangedThing[];
  rules: RuleChange[];
}
