// The card's Abilities tab: the passive and the spells as icon tabs with their keys, then the
// picked one's name and text.
import type { FunctionComponent } from "preact";
import { lolGameDataUrl } from "../../../../lib/game-data";
import { textFromHtml } from "../../../../lib/localized";
import type { Ability, Champion } from "../../state/types";

export interface Props {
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

export const AbilityPanel: FunctionComponent<Props> = ({
  patch,
  champion,
  selected,
  onSelect,
  lang,
}) => {
  const abs: [string, Ability][] = [
    ["P", champion.passive],
    ...champion.spells.map((s, i): [string, Ability] => [
      (s.spellKey || "qwer"[i] || "").toUpperCase(),
      s,
    ]),
  ];
  const a = abs[selected] || abs[0];
  return (
    <>
      <div class="ability-panel__list" role="tablist">
        {abs.map(([k, x], i) => (
          <button
            type="button"
            role="tab"
            class={`ability-panel__ability${i === selected ? " is-selected" : ""}`}
            aria-selected={i === selected}
            aria-label={x.name}
            title={x.name}
            onClick={() => onSelect(i)}
          >
            <img src={lolGameDataUrl(patch, x.abilityIconPath)} alt="" />
            <kbd>{k}</kbd>
          </button>
        ))}
      </div>
      <div class="ability-panel__description" lang={lang}>
        <b>{a[1].name}</b>
        <p>{textFromHtml(a[1].description)}</p>
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") AbilityPanel.displayName = "AbilityPanel";
