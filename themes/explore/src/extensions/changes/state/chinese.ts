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
};

/** "BaseDamage" -> "基础伤害" on a Chinese page, undefined for the rest */
export const nameInChinese = (name: string) =>
  window.CD.lang.startsWith("zh") ? NAMES[name] : undefined;
