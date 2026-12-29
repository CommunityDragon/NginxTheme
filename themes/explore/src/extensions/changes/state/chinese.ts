// Chinese for the names Riot gives its numbers most often. The game files have them in English only;
// a name that is not here stays English.
const NAMES: Record<string, string> = {
  BaseDamage: "基础伤害",
  TotalDamage: "总伤害",
  Damage: "伤害",
  DamagePerSecond: "每秒伤害",
  MaxDamage: "最大伤害",
  MinDamage: "最小伤害",
  BonusDamage: "额外伤害",
  ADRatio: "攻击力加成",
  APRatio: "法术强度加成",
  BonusADRatio: "额外攻击力加成",
  SlowAmount: "减速幅度",
  SlowPercent: "减速幅度",
  SlowDuration: "减速时间",
  StunDuration: "眩晕时间",
  Duration: "持续时间",
  BuffDuration: "增益持续时间",
  Cooldown: "冷却时间",
  ShieldAmount: "护盾值",
  BaseShield: "基础护盾值",
  TotalShield: "总护盾值",
  ShieldDuration: "护盾持续时间",
  HealAmount: "治疗量",
  BaseHeal: "基础治疗量",
  TotalHeal: "总治疗量",
  MoveSpeed: "移动速度",
  BonusMoveSpeed: "额外移动速度",
  AttackSpeed: "攻击速度",
  BonusAttackSpeed: "额外攻击速度",
  BaseHealing: "基础治疗量",
  MonsterDamage: "对野怪伤害",
  MinionDamage: "对小兵伤害",
  ADDamage: "物理伤害",
  APDamage: "法术伤害",
  DamageAP: "法术伤害",
  DamageAD: "物理伤害",
  HealAP: "治疗量",
  APHeal: "治疗量",
  ShieldAP: "护盾值",
  APShield: "护盾值",
  Health: "生命值",
  HealthBonus: "额外生命值",
  ADBonus: "额外攻击力",
  APBonus: "额外法术强度",
  ManaGain: "获得法力值",
  StartingMana: "初始法力值",
  Chance: "几率",
  GoldChance: "金币几率",
  GoldCount: "金币数量",
  GoldAmount: "金币数量",
  ChampionsCount: "英雄数量",
  ComponentCount: "基础装备数量",
  ItemQuantity: "装备数量",
};

/** the characters above that are written differently in Taiwan and Hong Kong, each before its other form */
const TRADITIONAL =
  "础礎伤傷总總额額术術强強击擊减減时時间間续續晕暈却卻护護疗療动動对對获獲几幾币幣数數备備装裝";

const inTraditional = (word: string) =>
  [...word]
    .map((sign) => {
      const at = TRADITIONAL.indexOf(sign);
      return at >= 0 && at % 2 === 0 ? TRADITIONAL[at + 1] : sign;
    })
    .join("");

/** "BaseDamage" -> "基础伤害" on a Chinese page, undefined for the rest */
export function nameInChinese(name: string, lang = window.CD.lang) {
  const word = NAMES[name];
  if (!word || !lang.startsWith("zh")) {
    return undefined;
  }
  return lang === "zh-TW" || lang === "zh-HK" ? inTraditional(word) : word;
}
