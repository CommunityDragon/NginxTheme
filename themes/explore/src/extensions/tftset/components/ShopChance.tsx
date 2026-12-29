// How likely one shop has a champion, at each level while nobody has bought any, and how many copies of it
// there are.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { COST_COLORS } from "../../../lib/tft-costs";
import { chanceInShort } from "../state/amounts";
import { chanceInShop } from "../state/chances";
import type { Champion } from "../state/files";
import { fullPool, isInShop } from "../state/rules";
import type { SetState } from "../state/tftset";
import { PageLink } from "./PageLink";
import { ShopCard } from "./ShopCard";

/** ShopChance's props */
export interface ShopChanceProps {
  t: Translate;
  state: SetState;
  champion: Champion;
}

/** nothing for a form that the shop never offers, or for a version without these numbers */
export const ShopChance: FunctionComponent<ShopChanceProps> = ({ t, state, champion }) => {
  const rules = state.rules.value;
  if (!rules || !isInShop(champion)) {
    return null;
  }

  const chances = rules.levels.map((row) => ({
    level: row.level,
    chance: chanceInShop(fullPool(champion, state.champions.value, row)),
  }));
  const most = Math.max(...chances.map(({ chance }) => chance));
  const maxLevel = rules.player?.maxLevel ?? rules.levels.length;
  return (
    <ShopCard
      title={t("chanceByLevel")}
      part="chance"
      aside={
        <>
          {t("nCopies", { n: champion.copies ?? 0 })}
          <PageLink state={state} to={{ kind: "shop", key: champion.key }} class="chip">
            {t("calculator")}
          </PageLink>
        </>
      }
    >
      <ol class="level-bars" style={{ "--cost": COST_COLORS[champion.cost] }}>
        {chances.map(({ level, chance }) => (
          <li
            key={level}
            class={lookOf(chance, level > maxLevel)}
            title={t("levelN", { n: level })}
          >
            <b class="num">{chance > 0 ? chanceInShort(chance) : "–"}</b>
            <i style={{ "--share": chance / most }} />
            <span class="num">{level}</span>
          </li>
        ))}
      </ol>
    </ShopCard>
  );
};

const lookOf = (chance: number, isAbove: boolean) =>
  [chance === 0 && "is-none", isAbove && "is-above"].filter(Boolean).join(" ") || undefined;

if (import.meta.env.MODE === "development") {
  ShopChance.displayName = "ShopChance";
}
