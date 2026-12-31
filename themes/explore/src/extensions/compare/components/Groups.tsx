// What is different in a JSON file, a card for each entry that changed.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { nameList } from "../../../lib/name-list";
import type { Difference, Group } from "../../../workers/compare/protocol";
import { DifferenceRow } from "./DifferenceRow";

/** Groups's props */
export interface GroupsProps {
  t: Translate;
  groups: Group[];
  /** what the visitor looks for */
  word: string;
}

/** cards drawn at once, and rows in one card */
const CARDS = 40;
const ROWS = 30;

/** the entries with the word in their name, in a field's or in a value */
export const Groups: FunctionComponent<GroupsProps> = ({ t, groups, word }) => {
  const [limit, setLimit] = useState(CARDS);
  const shown = groups.map((group) => matching(group, word.trim().toLowerCase())).filter(hasRows);
  const left = shown.length - limit;

  return (
    <div class="compare-cards">
      {shown.slice(0, limit).map((group) => (
        <GroupCard key={`${group.name} ${word}`} t={t} group={group} />
      ))}
      {shown.length === 0 && word && <p class="compare-none">{t("noMatch", { word })}</p>}
      {left > 0 && (
        <button type="button" class="btn" onClick={() => setLimit(limit + CARDS)}>
          {t("more", { n: left })}
        </button>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Groups.displayName = "Groups";
}

const hasRows = ({ differences }: Group) => differences.length > 0;

/** the group with the differences that have the word; all of them when its name has it */
function matching(group: Group, word: string): Group {
  const names = [group.name, group.type, ...(group.alike ?? [])].join(" ");
  const isNamed = names.toLowerCase().includes(word);
  return isNamed
    ? group
    : { ...group, differences: group.differences.filter((one) => textOf(one).includes(word)) };
}

const textOf = ({ path, before, after }: Difference) =>
  `${path.join(" ")} ${before?.text ?? ""} ${after?.text ?? ""}`.toLowerCase();

/** an entry's name and what the game calls it, over its values */
function GroupCard({ t, group }: { t: Translate; group: Group }) {
  const [limit, setLimit] = useState(ROWS);
  const { name, type, fate, differences, alike } = group;
  const left = differences.length - limit;
  return (
    <article class="compare-card">
      {name && (
        <header class="compare-card__header">
          <h3>{name}</h3>
          {type && <span class="compare-card__type">{type}</span>}
          {fate !== "changed" && <span class={`compare-fate is-${fate}`}>{t(fate)}</span>}
        </header>
      )}
      {alike && (
        <details class="compare-alike">
          <summary>{t("alike", { n: alike.length })}</summary>
          <p>{nameList(alike)}</p>
        </details>
      )}
      <dl>
        {differences.slice(0, limit).map((difference) => (
          <DifferenceRow key={difference.path.join("/")} t={t} difference={difference} />
        ))}
      </dl>
      {left > 0 && (
        <button type="button" class="btn" onClick={() => setLimit(limit + ROWS)}>
          {t("more", { n: left })}
        </button>
      )}
    </article>
  );
}
