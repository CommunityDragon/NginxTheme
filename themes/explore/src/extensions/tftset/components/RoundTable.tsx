// Which rounds each stage has, as the signs the game has for them, and what a lost one costs in health.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { RoundKind, Rules } from "../state/rules";
import { ShopCard } from "./ShopCard";

/** RoundTable's props */
export interface RoundTableProps {
  t: Translate;
  /** "tft/latest" */
  version: string;
  rules: Rules;
}

/** the signs for the patches of League, whose client had none of these pictures */
const SIGNS_FOLDER = "/tft/latest/tft/plugins/gamefeatures/set_shared/content/rounds/icons";

const SIGNS: Record<string, string> = {
  players: "combat/combatcurrent",
  monsters: "minions/minionscurrent",
  carousel: "carousel/draftcurrent",
  augment: "augment/augmentcurrent",
  encounter: "encounter/encountercurrent",
};

/** the address of a kind's sign */
function signOf(kind: RoundKind, version: string, { roundIcons }: Rules) {
  const inFiles = roundIcons?.[kind];
  return inFiles ? `/${version}/${inFiles}` : SIGNS[kind] && `${SIGNS_FOLDER}/${SIGNS[kind]}.png`;
}

/** a kind that came after the dictionaries has the game's word: "Duel" */
function nameOfKind(kind: RoundKind, t: Translate) {
  const key = `round_${kind}`;
  const name = t(key);
  return name === key ? kind[0].toUpperCase() + kind.slice(1) : name;
}

/** a row for each stage, and what the signs mean */
export const RoundTable: FunctionComponent<RoundTableProps> = ({ t, version, rules }) => {
  const { stages, player } = rules;
  const most = Math.max(...stages.map(({ rounds }) => rounds.length));
  const columns = Array.from({ length: most }, (_, index) => index);
  const hasDamage = stages.some(({ damage }) => damage !== undefined);
  // those of today in the order they always had, and what is new after them
  const played = new Set(stages.flatMap(({ rounds }) => rounds));
  const known = Object.keys(SIGNS).filter((kind) => played.has(kind));
  const kinds = [...new Set([...known, ...played])];

  return (
    <ShopCard
      title={t("rounds")}
      part="rounds"
      aside={player && `${t("stat_health")} ${player.health}`}
    >
      <table class="shop-table round-table">
        <thead>
          <tr>
            <th scope="col">{t("stage")}</th>
            {columns.map((index) => (
              <th key={index} scope="col" class="num">
                {index + 1}
              </th>
            ))}
            {hasDamage && <th scope="col">{t("lostRound")}</th>}
          </tr>
        </thead>
        <tbody>
          {stages.map(({ stage, rounds, damage }) => (
            <tr key={stage}>
              <th scope="row" class="num">
                {stage}
              </th>
              {columns.map((index) => (
                <td key={index}>
                  {rounds[index] && (
                    <Sign
                      url={signOf(rounds[index], version, rules)}
                      kind={rounds[index]}
                      title={`${stage}-${index + 1} ${nameOfKind(rounds[index], t)}`}
                    />
                  )}
                </td>
              ))}
              {hasDamage && (
                <td class="num">
                  <b>{damage ?? "–"}</b>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <ul class="round-names">
        {kinds.map((kind) => (
          <li key={kind}>
            <Sign url={signOf(kind, version, rules)} kind={kind} />
            {nameOfKind(kind, t)}
          </li>
        ))}
      </ul>
    </ShopCard>
  );
};

if (import.meta.env.MODE === "development") {
  RoundTable.displayName = "RoundTable";
}

/** Sign's props */
interface SignProps {
  /** nothing when no file has a picture for it */
  url: string | undefined;
  kind: RoundKind;
  /** none where its name is beside it */
  title?: string;
}

/** the picture of a round */
function Sign({ url, kind, title = "" }: SignProps) {
  return url ? (
    <img
      src={url}
      alt={title}
      title={title}
      width={24}
      height={24}
      class={`round-sign is-${kind}`}
    />
  ) : (
    <span title={title}>?</span>
  );
}
