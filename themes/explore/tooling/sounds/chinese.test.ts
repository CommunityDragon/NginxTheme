// The titles of the sounds on a Chinese page (src/extensions/sounds/state/chinese.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { bankInChinese, inChinese } from "../../src/extensions/sounds/state/chinese.ts";

const CHAMPIONS: Record<string, string> = { lucian: "圣枪游侠", missfortune: "赏金猎人" };
const championOf = (key: string) => CHAMPIONS[key];

test("known words are Chinese, keys and numbers stay", () => {
  const cases: [string, string][] = [
    ["First", "首次"],
    ["Basic Attack 2 · cast", "普攻 2 · 施放"],
    ["E Missile · hit", "E 弹道 · 命中"],
    ["RW · On Buff Activate", "RW · 增益生效时"],
    ["Chat 02", "聊天 2"],
    ["With Lucian Near", "圣枪游侠在附近"],
    ["Miss Fortune", "赏金猎人"],
    ["Turret Lost Enemy Team", "防御塔被摧毁（敌方）"],
    ["Penta Kill You Your Team", "五杀（你）（我方）"],
  ];
  for (const [title, chinese] of cases) {
    assert.equal(inChinese(title, championOf), chinese, title);
  }
});

test("a part with an unknown word stays English as a whole", () => {
  assert.equal(inChinese("Null Lance · hit", championOf), "Null Lance · 命中");
  assert.equal(inChinese("Bandage Toss Missile", championOf), "Bandage Toss Missile");
});

test("the names of banks", () => {
  const cases: [string, string][] = [
    ["Howling Abyss · Female 1 · King Poro", "嚎哭深渊 · 女声 1 · 魄罗王"],
    ["Summoner's Rift · Krug Mini Mini", "召唤师峡谷 · 迷你石甲虫"],
    ["Arena Skin · Set 5.5 · Kitchen", "棋盘 · 赛季 5.5 · Kitchen"],
    ["Global · Female 1 Worlds 23", "通用 · 女声 1 全球总决赛 23"],
  ];
  for (const [title, chinese] of cases) {
    assert.equal(bankInChinese(title), chinese, title);
  }
});

test("what is Chinese already stays", () => {
  assert.equal(inChinese("疾风剑豪", championOf), "疾风剑豪");
});
