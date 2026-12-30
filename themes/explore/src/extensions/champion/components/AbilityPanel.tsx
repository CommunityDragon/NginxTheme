// The card's Abilities tab: the passive and the spells as icon tabs with their keys, then the
// picked one's name and text, and links to their real numbers and to what patches changed on them.
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { Icon } from "../../../components/Icon";
import { championChangesUrl } from "../../../lib/changes-url";
import { smallClientPicture } from "../../../lib/game-data";
import { textFromHtml } from "../../../lib/localized";
import { championNumbersUrl } from "../../../lib/numbers-url";
import type { Ability, Champion } from "../state/types";

/** AbilityPanel's props */
export interface AbilityPanelProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the champion shown */
  champion: Champion;
  /** the picked ability: 0 the passive, then the spells (the card keeps it across tabs) */
  selected: number;
  /** picks an ability by that index */
  onSelect: (index: number) => void;
  /** the data's language when it is not the page's */
  lang?: string;
}

/** the passive and the spells as tabs, and the picked one's name and text */
export const AbilityPanel: FunctionComponent<AbilityPanelProps> = ({
  patch,
  champion,
  selected,
  onSelect,
  lang,
}) => {
  const abilities: [string, Ability][] = [
    ["P", champion.passive],
    ...champion.spells.map((spell, i): [string, Ability] => [
      (spell.spellKey || "qwer"[i] || "").toUpperCase(),
      spell,
    ]),
  ];
  const picked = abilities[selected] || abilities[0];
  return (
    <>
      <div class="ability-panel__list" role="tablist">
        {abilities.map(([keyLabel, ability], i) => (
          <button
            type="button"
            role="tab"
            class={`ability-panel__ability${i === selected ? " is-selected" : ""}`}
            aria-selected={i === selected}
            aria-label={ability.name}
            title={ability.name}
            onClick={() => onSelect(i)}
          >
            <img src={smallClientPicture(patch, ability.abilityIconPath, 160)} alt="" />
            <kbd>{keyLabel}</kbd>
          </button>
        ))}
      </div>
      <div class="ability-panel__description" lang={lang}>
        <b>{picked[1].name}</b>
        <p>{textFromHtml(picked[1].description)}</p>
      </div>
      <div class="ability-panel__links">
        <a class="chip" href={championNumbersUrl(patch, champion.alias)}>
          <Icon name="sword" class="sm" />
          {t("champion.numbers")}
        </a>
        <a class="chip" href={championChangesUrl(champion.alias)}>
          <Icon name="changes" class="sm" />
          {t("tools.changes")}
        </a>
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  AbilityPanel.displayName = "AbilityPanel";
}
