// The line under an ability's name: cooldown, cost, range and charges at the picked rank.
import type { FunctionComponent } from "preact";
import { RankList } from "../../../components/RankList";
import { written } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { type Ability, textLang } from "../state/files";
import { atRank, hastened } from "../state/work-out";

/** CastFacts' props */
export interface CastFactsProps {
  t: Translate;
  ability: Ability;
  rank: number;
  /** shortens cooldowns */
  haste: number;
}

/** as short as a sword or as far as the whole map says nothing */
const SHORTEST_RANGE = 150;
const FARTHEST_RANGE = 19000;

/** the game leaves what an ability does not have at 0 */
const has = (list?: number[]): list is number[] => list?.some((value) => value > 0) === true;

const isTelling = (range?: number[]): range is number[] =>
  has(range) && range[0] > SHORTEST_RANGE && range[0] < FARTHEST_RANGE;

/** nothing for a passive without any of them */
export const CastFacts: FunctionComponent<CastFactsProps> = ({ t, ability, rank, haste }) => {
  const { cooldown, costText, range, charges, recharge, ranks } = ability;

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
