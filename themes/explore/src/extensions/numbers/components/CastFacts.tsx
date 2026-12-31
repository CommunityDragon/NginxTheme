// The line under an ability's name: cooldown, cost, range, charges, how long it takes and what it shoots, at the picked rank.
import type { FunctionComponent } from "preact";
import { RankList } from "../../../components/RankList";
import { written } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { type Ability, textLang } from "../state/files";
import { flightsOf, isCast, widthOf } from "../state/timing";
import { atRank, has, hastened, isTelling } from "../state/work-out";

/** CastFacts' props */
export interface CastFactsProps {
  t: Translate;
  ability: Ability;
  rank: number;
  /** shortens cooldowns */
  haste: number;
}

/** nothing for a passive without any of them */
export const CastFacts: FunctionComponent<CastFactsProps> = ({ t, ability, rank, haste }) => {
  const { cooldown, costText, range, charges, recharge, ranks, castTime, channel } = ability;
  const speeds = flightsOf(ability).map((flight) => [...new Set(flight)].map(written).join("–"));
  const width = widthOf(ability);

  const seconds = (value: number) => t("seconds", { n: written(hastened(value, haste)) });

  const facts = [
    has(cooldown) && (
      <Fact label={t("cooldown")} list={cooldown} isChanged={haste > 0}>
        {seconds(atRank(cooldown, rank))}
      </Fact>
    ),
    has(recharge) && (
      <Fact label={t("recharge")} list={recharge} isChanged={haste > 0}>
        {seconds(atRank(recharge, rank))}
      </Fact>
    ),
    has(charges) && (
      <Fact label={t("charges")} list={charges}>
        {written(atRank(charges, rank))}
      </Fact>
    ),
    costText && (
      <Fact label={t("cost")}>
        <span lang={textLang}>
          <RankList text={costText} ranks={ranks} rank={rank} />
        </span>
      </Fact>
    ),
    isTelling(range) && (
      <Fact label={t("range")} list={range}>
        {written(atRank(range, rank))}
      </Fact>
    ),
    castTime !== undefined && isCast(castTime) && (
      <Fact label={t("castTime")}>{t("seconds", { n: written(castTime) })}</Fact>
    ),
    has(channel) && (
      <Fact label={t("channel")} list={channel}>
        {t("seconds", { n: written(atRank(channel, rank)) })}
      </Fact>
    ),
    speeds.length > 0 && <Fact label={t("missileSpeed")}>{speeds.join(", ")}</Fact>,
    width !== undefined && <Fact label={t("missileWidth")}>{written(width)}</Fact>,
  ].filter(Boolean);

  return facts.length > 0 ? <dl class="cast-facts">{facts}</dl> : null;
};

if (import.meta.env.MODE === "development") {
  CastFacts.displayName = "CastFacts";
}

/** Fact's props */
interface FactProps {
  label: string;
  /** the number of every rank, which follows when they differ */
  list?: number[];
  /** the value is no longer the one in the list */
  isChanged?: boolean;
  children: preact.ComponentChildren;
}

function Fact({ label, list = [], isChanged = false, children }: FactProps) {
  const isListed = new Set(list).size > 1 || (isChanged && list.length > 0);
  return (
    <div>
      <dt>{label}</dt>
      <dd class="num">
        {children}
        {isListed && <small>{[...new Set(list)].map(written).join("/")}</small>}
      </dd>
    </div>
  );
}
