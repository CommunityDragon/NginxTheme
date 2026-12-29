// Which rounds each stage has, as the signs the game has for them, and what a lost one costs in health.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { oldSetOf } from "../../../lib/tft-old-sets";
import type { RoundKind, Rules } from "../state/rules";
import { ShopCard } from "./ShopCard";

/** RoundTable's props */
export interface RoundTableProps {
  t: Translate;
  /** "tft/latest" */
  version: string;
  rules: Rules;
}

/** below a version's folder; League's client had none of these pictures */
const signsOf = (version: string) =>
  `/${oldSetOf(version) ? "tft/latest" : version}/tft/plugins/gamefeatures/set_shared/content/rounds/icons`;

/** the signs the game has over the board while such a round runs */
const SIGNS: Record<RoundKind, string> = {
  players: "combat/combatcurrent",
  monsters: "minions/minionscurrent",
  carousel: "carousel/draftcurrent",
  augment: "augment/augmentcurrent",
  encounter: "encounter/encountercurrent",
};

const KINDS = Object.keys(SIGNS) as RoundKind[];

/** a row for each stage, and what the signs mean */
export const RoundTable: FunctionComponent<RoundTableProps> = ({ t, version, rules }) => {
  const { stages, player } = rules;
  const most = Math.max(...stages.map(({ rounds }) => rounds.length));
  const columns = Array.from({ length: most }, (_, index) => index);
  const hasDamage = stages.some(({ damage }) => damage !== undefined);
  // every kind has its name below in the sets of today; the first ones did not have all of them
  const kinds = KINDS.filter(
    (kind) => player || stages.some(({ rounds }) => rounds.includes(kind)),
  );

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
                      version={version}
                      kind={rounds[index]}
                      title={`${stage}-${index + 1} ${t(`round_${rounds[index]}`)}`}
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
            <Sign version={version} kind={kind} />
            {t(`round_${kind}`)}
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
  version: string;
  kind: RoundKind;
  /** none where its name is beside it */
  title?: string;
}

/** a kind of round that a new set comes with has no sign here yet */
function Sign({ version, kind, title = "" }: SignProps) {
  return SIGNS[kind] ? (
    <img
      src={`${signsOf(version)}/${SIGNS[kind]}.png`}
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
