// Chinese for the names Riot gives its numbers. The game files have them in English only, mostly out of the same
// few hundred words: a new name made of those needs nothing here. A name with a word that is not known stays
// English as a whole, so nothing is half of each.
import { spelledOut } from "../../../lib/words.ts";

/** words, and phrases that are more than their words, in small letters. "" leaves the word out */
const WORDS: Record<string, string> = {
  // the numbers of a champion
  ad: "攻击力",
  tad: "总攻击力",
  "t ad": "总攻击力",
  bad: "额外攻击力",
  "attack damage": "攻击力",
  ap: "法术强度",
  "ability power": "法术强度",
  adap: "攻击力和法术强度",
  "adaptive force": "适应之力",
  as: "攻击速度",
  "attack speed": "攻击速度",
  ms: "移动速度",
  "move speed": "移动速度",
  "movement speed": "移动速度",
  movespeed: "移动速度",
  oocms: "脱离战斗移动速度",
  ooc: "脱离战斗",
  ah: "技能急速",
  haste: "急速",
  "ability haste": "技能急速",
  "ultimate haste": "终极技能急速",
  "ult haste": "终极技能急速",
  cd: "冷却时间",
  cooldown: "冷却时间",
  cooldowns: "冷却时间",
  cdr: "冷却缩减",
  "cooldown reduction": "冷却缩减",
  "cooldown refund": "冷却返还",
  "cd refund": "冷却返还",
  crit: "暴击",
  critical: "暴击",
  "critical strike": "暴击",
  "crit chance": "暴击几率",
  "crit damage": "暴击伤害",
  "crit mod": "暴击系数",
  health: "生命值",
  hp: "生命值",
  "current health": "当前生命值",
  "missing health": "已损失生命值",
  "missing hp": "已损失生命值",
  "missing mana": "已损失法力值",
  mana: "法力值",
  "starting mana": "初始法力值",
  "mana gain": "获得法力值",
  energy: "能量",
  fury: "怒气",
  resource: "资源",
  armor: "护甲",
  armour: "护甲",
  mr: "魔法抗性",
  "magic resist": "魔法抗性",
  "magic resistance": "魔法抗性",
  "magic resistances": "魔法抗性",
  resists: "双抗",
  resist: "抗性",
  resistance: "抗性",
  resistances: "双抗",
  defenses: "双抗",
  pen: "穿透",
  penetration: "穿透",
  "armor pen": "护甲穿透",
  "magic pen": "法术穿透",
  lethality: "穿甲",
  lifesteal: "生命偷取",
  "life steal": "生命偷取",
  omnivamp: "全能吸血",
  "omni vamp": "全能吸血",
  "spell vamp": "法术吸血",
  tenacity: "韧性",
  durability: "伤害减免",
  regen: "回复",
  regeneration: "回复",
  "health regen": "生命回复",
  "hp regen": "生命回复",
  "mana regen": "法力回复",
  range: "距离",
  "attack range": "攻击距离",
  "cast range": "施法距离",
  stat: "属性",
  stats: "属性",

  // what is done with them
  damage: "伤害",
  dmg: "伤害",
  "ad damage": "物理伤害",
  "damage ad": "物理伤害",
  "physical damage": "物理伤害",
  "ap damage": "法术伤害",
  "damage ap": "法术伤害",
  "magic damage": "魔法伤害",
  "true damage": "真实伤害",
  "monster damage": "对野怪伤害",
  "minion damage": "对小兵伤害",
  "champion damage": "对英雄伤害",
  "tower damage": "对防御塔伤害",
  "turret damage": "对防御塔伤害",
  "structure damage": "对建筑物伤害",
  "damage over time": "持续伤害",
  dot: "持续伤害",
  "dot damage": "持续伤害",
  dps: "每秒伤害",
  "damage taken": "所受伤害",
  "damage reduction": "伤害减免",
  dr: "伤害减免",
  heal: "治疗量",
  "heal amount": "治疗量",
  "heal ap": "治疗量",
  "ap heal": "治疗量",
  healing: "治疗量",
  shield: "护盾值",
  "shield amount": "护盾值",
  "shield value": "护盾值",
  "shield ap": "护盾值",
  "ap shield": "护盾值",
  "shield duration": "护盾持续时间",
  "health bonus": "额外生命值",
  "hp bonus": "额外生命值",
  "ad bonus": "额外攻击力",
  "ap bonus": "额外法术强度",
  "as bonus": "额外攻击速度",
  "attack speed bonus": "额外攻击速度",
  "ms bonus": "额外移动速度",
  "damage bonus": "额外伤害",
  "armor bonus": "额外护甲",
  "on hit": "攻击特效",
  onhit: "攻击特效",
  "grievous wounds": "重伤",
  "grievous wound": "重伤",
  shred: "削减",
  slow: "减速",
  slows: "减速",
  "slow amount": "减速幅度",
  "slow percent": "减速幅度",
  "slow resist": "减速抗性",
  stun: "眩晕",
  root: "禁锢",
  snare: "禁锢",
  fear: "恐惧",
  charm: "魅惑",
  silence: "沉默",
  taunt: "嘲讽",
  suppress: "压制",
  suppression: "压制",
  blind: "致盲",
  sleep: "睡眠",
  drowsy: "昏昏欲睡",
  cc: "控制",
  "crowd control": "控制",
  knockup: "击飞",
  "knock up": "击飞",
  knockback: "击退",
  "knock back": "击退",
  pull: "拉拽",
  dash: "突进",
  leap: "跃击",
  jump: "跳跃",
  stealth: "潜行",
  invisibility: "隐形",
  reveal: "显形",
  vision: "视野",
  detection: "侦测",
  execute: "斩杀",
  execution: "斩杀",
  burn: "灼烧",
  bleed: "流血",
  poison: "中毒",
  explosion: "爆炸",
  explode: "爆炸",
  detonation: "引爆",
  detonate: "引爆",
  burst: "爆发",
  impact: "冲击",
  splash: "溅射",
  bounce: "弹射",
  bounces: "弹射",
  chain: "连锁",
  revive: "复活",
  death: "死亡",
  spawn: "生成",
  attack: "攻击",
  attacks: "攻击",
  aa: "普攻",
  auto: "普攻",
  autos: "普攻",
  "auto attack": "普攻",
  "auto attacks": "普攻",
  "basic attack": "普攻",
  "basic attacks": "普攻",
  spell: "技能",
  spells: "技能",
  ability: "技能",
  abilities: "技能",
  passive: "被动",
  active: "主动",
  ult: "终极技能",
  ultimate: "终极技能",
  cast: "施法",
  casts: "施法",
  recast: "再次施放",
  channel: "引导",
  "channel duration": "引导时间",
  charge: "充能",
  charges: "充能",
  "charge time": "充能时间",
  "max charges": "最大充能数",
  recharge: "充能",
  "recharge time": "充能时间",
  ammo: "充能",
  "max ammo": "最大充能数",
  hit: "命中",
  hits: "命中",
  proc: "触发",
  trigger: "触发",
  transform: "变身",
  transformation: "变身",
  takedown: "参与击杀",
  takedowns: "参与击杀",
  kill: "击杀",
  kills: "击杀",
  assist: "助攻",
  assists: "助攻",
  buff: "增益",
  debuff: "减益",
  mark: "标记",
  marks: "标记",
  aura: "光环",
  stack: "层数",
  stacks: "层数",
  "stack duration": "层数持续时间",
  "starting stacks": "初始层数",
  level: "等级",
  levels: "等级",
  rank: "技能等级",
  gold: "金币",
  xp: "经验值",
  reward: "奖励",
  cost: "消耗",
  "mana cost": "法力消耗",
  refund: "返还",
  reset: "重置",
  combat: "战斗",
  "out of combat": "脱离战斗",
  "in combat": "战斗中",

  // who and what is hit, and where
  ally: "友军",
  allies: "友军",
  allied: "友军",
  enemy: "敌人",
  enemies: "敌人",
  target: "目标",
  targets: "目标",
  "primary target": "主要目标",
  "secondary target": "次要目标",
  "secondary targets": "次要目标",
  self: "自身",
  champ: "英雄",
  champs: "英雄",
  champion: "英雄",
  champions: "英雄",
  minion: "小兵",
  minions: "小兵",
  monster: "野怪",
  monsters: "野怪",
  "jungle monster": "野怪",
  "jungle monsters": "野怪",
  "epic monster": "史诗级野怪",
  "epic monsters": "史诗级野怪",
  "large monster": "大型野怪",
  "large monsters": "大型野怪",
  tower: "防御塔",
  towers: "防御塔",
  turret: "防御塔",
  turrets: "防御塔",
  structure: "建筑物",
  structures: "建筑物",
  unit: "单位",
  units: "单位",
  clone: "分身",
  pet: "宠物",
  trap: "陷阱",
  traps: "陷阱",
  ward: "守卫",
  wards: "守卫",
  melee: "近战",
  ranged: "远程",
  wall: "墙体",
  walls: "墙体",
  terrain: "地形",
  brush: "草丛",
  zone: "区域",
  area: "区域",
  ring: "圆环",
  center: "中心",
  edge: "边缘",
  inner: "内圈",
  outer: "外圈",
  aoe: "范围",
  "ao e": "范围",
  cone: "锥形",
  beam: "光束",
  wave: "波次",
  waves: "波次",
  missile: "飞行物",
  missiles: "飞行物",
  bolt: "弩箭",
  bolts: "弩箭",
  bullet: "子弹",
  bullets: "子弹",
  arrow: "箭矢",
  arrows: "箭矢",
  rocket: "火箭",
  rockets: "火箭",
  bomb: "炸弹",
  bombs: "炸弹",
  soul: "灵魂",
  souls: "灵魂",
  item: "装备",
  items: "装备",
  component: "基础装备",
  components: "基础装备",
  round: "回合",
  rounds: "回合",
  stage: "阶段",
  stages: "阶段",
  phase: "阶段",
  combats: "战斗",
  reroll: "刷新",
  rerolls: "刷新",

  // how much, how long, how far
  base: "基础",
  bonus: "额外",
  extra: "额外",
  additional: "额外",
  total: "总",
  final: "最终",
  modified: "加成后",
  flat: "固定",
  initial: "初始",
  starting: "初始",
  start: "起始",
  max: "最大",
  maximum: "最大",
  min: "最小",
  minimum: "最小",
  low: "低",
  high: "高",
  "low health": "低生命值",
  small: "小型",
  big: "大型",
  large: "大型",
  full: "满",
  half: "一半",
  double: "双倍",
  first: "首次",
  second: "第二次",
  third: "第三次",
  secondary: "次要",
  primary: "主要",
  subsequent: "后续",
  empowered: "强化",
  enhanced: "强化",
  empower: "强化",
  upgrade: "升级",
  upgraded: "升级后",
  reduced: "降低后",
  increased: "提升后",
  ratio: "加成",
  ratios: "加成",
  scaling: "加成",
  scale: "加成",
  percent: "百分比",
  percentage: "百分比",
  perc: "百分比",
  amount: "数值",
  value: "数值",
  mod: "系数",
  modifier: "系数",
  mult: "系数",
  multiplier: "系数",
  scalar: "系数",
  coefficient: "系数",
  amp: "增幅",
  amplification: "增幅",
  increase: "提升",
  boost: "提升",
  growth: "成长",
  gain: "获得量",
  reduction: "降低",
  decrease: "降低",
  penalty: "惩罚",
  cap: "上限",
  limit: "上限",
  floor: "下限",
  threshold: "阈值",
  breakpoint: "临界点",
  chance: "几率",
  conversion: "转化",
  restore: "回复量",
  effect: "效果",
  effects: "效果",
  effectiveness: "效果",
  strength: "强度",
  count: "数量",
  number: "数量",
  quantity: "数量",
  duration: "持续时间",
  "effect duration": "效果持续时间",
  lifetime: "存在时间",
  time: "时间",
  times: "次数",
  timer: "计时",
  delay: "延迟",
  window: "时间窗口",
  "grace period": "宽限时间",
  period: "周期",
  interval: "间隔",
  frequency: "频率",
  rate: "速率",
  cadence: "间隔",
  "tick rate": "生效间隔",
  "tick interval": "生效间隔",
  "tick damage": "每跳伤害",
  "tick heal": "每跳治疗量",
  ticks: "跳数",
  lockout: "锁定时间",
  linger: "残留时间",
  decay: "衰减",
  falloff: "衰减",
  "fall off": "衰减",
  buffer: "缓冲",
  seconds: "秒数",
  minutes: "分钟数",
  speed: "速度",
  distance: "距离",
  dist: "距离",
  radius: "半径",
  width: "宽度",
  length: "长度",
  height: "高度",
  size: "体型",
  angle: "角度",
  travel: "飞行",
  "travel time": "飞行时间",
  "travel distance": "飞行距离",
  star: "星级",
  stars: "星级",
  gp10: "每 10 秒金币",
  interest: "利息",
  game: "对局",
  "pick up": "拾取",
  pickup: "拾取",
  drop: "掉落",
  drops: "掉落",
  win: "胜利",
  loss: "损失",
  required: "所需",
  requirement: "所需",
  current: "当前",
  lost: "已损失",
  taken: "所受",
  stored: "储存",
  permanent: "永久",
  repeat: "重复",
  end: "结束",
  grant: "给予",
  drain: "吸取",
  steal: "偷取",
  shot: "射击",
  shots: "射击",
  headshot: "爆头",
  "head shot": "爆头",
  strike: "打击",
  strikes: "打击",
  slash: "斩击",
  slam: "猛击",
  projectile: "飞行物",
  projectiles: "飞行物",
  shadow: "暗影",
  fire: "火焰",
  magic: "魔法",
  physical: "物理",
  true: "真实",
  form: "形态",
  mode: "模式",
  team: "队伍",
  teamwide: "全队",
  "single target": "单体",
  legendary: "传说",
  augment: "强化符文",
  augments: "强化符文",
  counter: "计数",
  counters: "计数",
  deaths: "死亡",
  pct: "百分比",
  refresh: "刷新",
  tooltip: "（说明）",
  tt: "（说明）",
  calc: "",
  calculated: "",
  and: "和",
};

/** what stands behind these comes first in Chinese: "damage per second" is "每秒伤害". The key is the English word,
 *  # the Chinese for what follows it */
const TURNED: Record<string, string> = {
  per: "每#",
  to: "对#",
  vs: "对#",
  against: "对#",
  of: "#",
  from: "来自#的",
  after: "#后",
  before: "#前",
  during: "#期间",
  between: "#之间",
  on: "#时",
  when: "#时",
  while: "#时",
  with: "#时",
  for: "#的",
  num: "#数量",
};

/** what stands in WORDS for those that something can be done to */
const SOMEBODY = /(敌人|友军|目标|英雄|小兵|野怪|防御塔|建筑物|单位|宠物|自身)$/;

/** what one is counted in, where that is another word than on its own */
const EACH: Record<string, string> = {
  "enemy hit": "名命中的敌人",
  "champion hit": "名命中的英雄",
  "target hit": "个命中的目标",
  second: "秒",
  sec: "秒",
  minute: "分钟",
  tick: "跳",
  stack: "层",
  "additional stack": "额外一层",
  level: "级",
  rank: "级",
  hit: "次命中",
  attack: "次攻击",
  auto: "次普攻",
  cast: "次施法",
  spell: "个技能",
  ability: "个技能",
  charge: "层充能",
  bounce: "次弹射",
  kill: "次击杀",
  takedown: "次参与击杀",
  champion: "名英雄",
  champ: "名英雄",
  target: "个目标",
  enemy: "名敌人",
  minion: "个小兵",
  round: "回合",
  stage: "阶段",
  proc: "次触发",
  trigger: "次触发",
  star: "星",
  monster: "个野怪",
  attacks: "次攻击",
  item: "件装备",
  soul: "个灵魂",
  trap: "个陷阱",
  missile: "个飞行物",
  bolt: "支弩箭",
  bullet: "发子弹",
  wave: "波",
};

/** numbers, and the keys of the abilities: "Q2" */
const KEPT = /^(\d+|[qwerp]\d*)$/;

const LONGEST = 3;

/** "damage max" and "damage ranged": Riot writes what kind of number it is last as often as first */
const LAST_OR_FIRST =
  /^(base|bonus|total|max|maximum|min|minimum|initial|flat|crit|melee|ranged|passive|active)$/;

/** where the last word is that something is true of, -1 for none */
const lastWhere = (words: string[], isIt: (word: string) => boolean) =>
  words.reduce((found, word, at) => (isIt(word) ? at : found), -1);

/** the Chinese of some words that follow each other, undefined when one of them is not known */
function inChinese(words: string[]): string | undefined {
  if (words.length === 0) {
    return "";
  }

  const turn = lastWhere(
    words,
    (word) => Object.hasOwn(TURNED, word) && !startsPhrase(words, word),
  );
  if (turn >= 0) {
    return turned(words, turn);
  }

  const known = longestAt(words, 0);
  const rest = known && inChinese(words.slice(known.length));
  return known && rest !== undefined ? join(known.text, rest) : undefined;
}

/** "on" of "on hit damage" belongs to it */
const startsPhrase = (words: string[], word: string) => {
  const at = words.lastIndexOf(word);
  return `${word} ${words[at + 1]}` in WORDS;
};

/** "damage | per | stack | ratio": only the first thing after the word goes with it */
function turned(words: string[], turn: number) {
  const isEach = words[turn] === "per";
  const behind = words.slice(turn + 1);
  const amount = /^\d+$/.test(behind[0] ?? "") ? behind.shift() : undefined;
  const thing = (isEach && !amount && longestAt(behind, 0, EACH)) || thingAt(behind);
  const others = thing && inChinese([...words.slice(0, turn), ...behind.slice(thing.length)]);
  if (!thing || others === undefined) {
    return undefined;
  }
  const place = TURNED[words[turn]].replace("#", amount ? ` ${amount} ${thing.text}` : thing.text);
  if (place.startsWith("对") && !SOMEBODY.test(place)) {
    return undefined;
  }
  return join(place, others);
}

/** "bonus health", "max mana": a phrase with what kind of it is meant */
function thingAt(words: string[]) {
  const first = longestAt(words, 0);
  const isKind = first?.length === 1 && LAST_OR_FIRST.test(words[0]);
  const second = isKind ? longestAt(words, 1) : undefined;
  return first && second
    ? { text: join(first.text, second.text), length: second.length + 1 }
    : first;
}

/** the longest known phrase that starts at a word */
function longestAt(words: string[], at: number, names = WORDS) {
  for (let length = Math.min(LONGEST, words.length - at); length > 0; length--) {
    const phrase = words.slice(at, at + length).join(" ");
    if (Object.hasOwn(names, phrase)) {
      return { text: names[phrase], length };
    }
  }
  return names === WORDS && KEPT.test(words[at] ?? "")
    ? { text: words[at].toUpperCase(), length: 1 }
    : undefined;
}

/** those first, behind the key of the ability; what is written for the tooltip last */
function inOrder(words: string[]) {
  const isNote = (word: string) => WORDS[word] === "（说明）";
  const notes = words.filter(isNote).slice(0, 1);
  const others = words.filter((word) => !isNote(word));
  const start = lastWhere(others, (word) => !LAST_OR_FIRST.test(word)) + 1;
  const moved = others.slice(start);
  if (start === 0 || moved.length === 0 || endsPhrase(others, start)) {
    return [...others, ...notes];
  }
  const after = KEPT.test(others[0]) && start > 1 ? 1 : 0;
  return [...others.slice(0, after), ...moved, ...others.slice(after, start), ...notes];
}

/** "health bonus" is a phrase of its own */
const endsPhrase = (words: string[], at: number) =>
  Object.hasOwn(WORDS, words.slice(Math.max(0, at - 1), at + 1).join(" "));

/** Chinese words stand together, letters and digits get a space on both sides */
const join = (one: string, other: string) =>
  [one, other]
    .filter(Boolean)
    .join(" ")
    .replace(/(?<=[\u4e00-\u9fff）]) (?=[\u4e00-\u9fff（])/g, "");

/** how long somebody cannot move is a time; what is an amount already needs no other word for it */
const shortened = (name: string) =>
  name
    .replace(
      /(减速|眩晕|禁锢|恐惧|魅惑|沉默|嘲讽|压制|致盲|睡眠|击飞|控制|潜行|显形)持续时间/,
      "$1时间",
    )
    .replace(/(量|值|速度|强度|攻击力|护甲|双抗|抗性|距离|几率|金币)(?:数值)/, "$1")
    .replace(/时间时间/, "时间")
    .replace(/等级 (\d+) ?/, "$1 级")
    .replace("额外额外", "额外");

/** the characters above that are written differently in Taiwan and Hong Kong, each before its other form */
const TRADITIONAL =
  "与與丛叢个個临臨传傳伤傷体體侦偵储儲内內军軍冲衝减減几幾击擊动動励勵区區单單卫衛却卻压壓参參双雙发發变變后後周週围圍圆圓墙牆备備复復头頭奖獎实實宠寵宽寬对對导導层層属屬币幣应應弹彈强強当當径徑御禦态態总總惧懼惩懲战戰护護损損敌敵数數斗鬥斩斬时時显顯晕暈术術杀殺来來极極标標残殘气氣测測溅濺满滿潜潛灵靈点點烧燒环環疗療础礎离離筑築级級终終经經结結给給续續缓緩缘緣缩縮罚罰胜勝脱脫范範获獲装裝视視触觸计計记記讽諷诗詩说說资資跃躍转轉边邊还還进進远遠连連迟遲适適钟鐘锁鎖锢錮锥錐长長间間阈閾队隊阶階隐隱韧韌频頻额額飞飛验驗";

const inTraditional = (word: string) =>
  [...word]
    .map((sign) => {
      const at = TRADITIONAL.indexOf(sign);
      return at >= 0 && at % 2 === 0 ? TRADITIONAL[at + 1] : sign;
    })
    .join("");

/** "BaseDamage" -> "基础伤害" on a Chinese page, undefined for a name with a word that is not known, and for all
 *  other languages */
export function nameInChinese(name: string, lang = window.CD.lang) {
  if (!lang.startsWith("zh")) {
    return undefined;
  }
  const text = inChinese(inOrder(spelledOut(name).toLowerCase().split(" ")));
  if (!text) {
    return undefined;
  }
  const word = shortened(text);
  return lang === "zh-TW" || lang === "zh-HK" ? inTraditional(word) : word;
}
