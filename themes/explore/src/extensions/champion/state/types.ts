// The game data the champion view reads: champion-summary.json's rows and each <id>.json.

/** a champion-summary.json row */
export interface Summary {
  id: number;
  name: string;
  alias: string;
  description: string;
  squarePortraitPath: string;
  roles: string[];
}

/** a skin in <id>.json */
export interface Skin {
  id: number;
  name: string;
  isBase: boolean;
  rarity: string;
  splashPath: string;
  tilePath: string;
}

/** the passive or a spell in <id>.json */
export interface Ability {
  name: string;
  abilityIconPath: string;
  description: string;
  spellKey?: string;
}

/** <id>.json */
export interface Champion extends Summary {
  title: string;
  tacticalInfo?: { difficulty: number };
  playstyleInfo?: Record<string, number>;
  chooseVoPath?: string;
  banVoPath?: string;
  stingerSfxPath?: string;
  skins: Skin[];
  passive: Ability;
  spells: Ability[];
}
