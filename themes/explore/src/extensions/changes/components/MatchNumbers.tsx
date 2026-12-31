// The way from a version of VALORANT to the numbers of agents, weapons and rules that it changed: another page
// shows them (src/extensions/agents).
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { type ChangedNumbers, changedNumbersUrl, changesIn } from "../../../lib/match-numbers";
import { nameList } from "../../../lib/name-list";
import type { Changes } from "../state/changes";

/** MatchNumbers' props */
export interface MatchNumbersProps {
  t: Translate;
  changes: Changes;
}

/** its room stays empty until the file is there, and where nobody can know */
export const MatchNumbers: FunctionComponent<MatchNumbersProps> = ({ t, changes }) => (
  <div class="match-numbers">
    <Line t={t} changes={changes} />
  </div>
);

if (import.meta.env.MODE === "development") {
  MatchNumbers.displayName = "MatchNumbers";
}

function Line({ t, changes }: MatchNumbersProps) {
  const all = changes.matchNumbers.value;
  const version = changes.version.value;
  if (!all || !version) {
    return null;
  }

  const changed = all.versions.find((one) => one.version === version);
  const href = changedNumbersUrl(version);
  if (changed && href) {
    return (
      <a href={href}>
        <b>{t("balance")}</b>
        <span class="match-numbers__names">{nameList(namesIn(changed, t))}</span>
        <span class="num">{changesIn(changed).toLocaleString(window.CD.lang)}</span>
        <Icon name="right" class="sm" />
      </a>
    );
  }

  // the oldest one has nothing before it, and older ones than that have no numbers
  const isCompared = version > all.first && !all.notKnown.includes(version);
  return !changed && isCompared ? <p>{t("noNumbers")}</p> : null;
}

const namesIn = ({ agents, weapons, rules }: ChangedNumbers, t: Translate) => [
  ...[...agents, ...weapons].map(({ name }) => name),
  ...(rules.length > 0 ? [t("matchRules")] : []),
];
