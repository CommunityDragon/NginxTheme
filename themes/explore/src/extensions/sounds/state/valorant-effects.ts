// One action can have several parts. Magazine out and magazine in both belong under Reload.
import type { Translate } from "../../../lib/dict.ts";
import { wordFor } from "../../../lib/words.ts";
import type { Line } from "./files.ts";
import type { Said } from "./games.ts";
import { asWords } from "./words.ts";

export const EFFECT_ORDER = [
  "fire",
  "attack",
  "reload",
  "equip",
  "inspect",
  "kill",
  "finisher",
  "slot_C",
  "slot_Q",
  "slot_E",
  "slot_X",
  "slot_passive",
  "select",
  "move",
  "footsteps",
];

export const UNASSIGNED = "other";

export function effectOf(line: Line, t: Translate, translated: (words: string) => string): Said {
  const { action, perspective, slot, detail } = line;
  const group = action === "magout" || action === "magin" ? "reload" : action;
  const moment = slot ? `slot_${slot}` : (group ?? "other");
  const parts = [
    action && wordFor(t, "action", action),
    detail && translated(asWords(detail)),
    perspective && t(`heard_${perspective}`),
  ];
  const title = parts.filter(Boolean).join(" · ") || asWords(line.event ?? line.id);
  return {
    moment,
    title,
    isGeneral: !detail && !perspective,
    search: [action, group, slot, group && wordFor(t, "action", group)].join(" "),
    skins: line.weapon ? [String(line.skin ?? UNASSIGNED)] : undefined,
  };
}
