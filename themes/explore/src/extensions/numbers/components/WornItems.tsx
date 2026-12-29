// The build's items under the abilities, with their texts worked out for the champion too.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { textLang } from "../state/files";
import { pictureOf } from "../state/lists";
import type { NumbersState } from "../state/numbers";
import { questionsOf, type Setup, usualAnswer, wearerOf } from "../state/wearer";
import { AbilityText } from "./AbilityText";
import { NumberField } from "./NumberField";
import { PageLink } from "./PageLink";

/** WornItems' props */
export interface WornItemsProps {
  t: Translate;
  state: NumbersState;
  setup: Setup;
}

/** a card for each item, which also takes it off again */
export const WornItems: FunctionComponent<WornItemsProps> = ({ t, state, setup }) => {
  if (setup.worn.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>{t("items")}</h3>
      <div class="numbers-cards numbers-cards--half">
        {setup.worn.map((item) => {
          const owner = String(item.id);
          return (
            <div key={item.id} class="numbers-card">
              <div class="ability-card__header">
                <img src={pictureOf(state.patch, item.icon)} alt="" width={44} height={44} />
                <h4 lang={textLang}>
                  <PageLink state={state} to={{ kind: "items", key: owner }}>
                    {item.name}
                  </PageLink>
                </h4>
                <button
                  type="button"
                  class="icon-button"
                  title={t("takeOff", { item: item.name })}
                  aria-label={t("takeOff", { item: item.name })}
                  onClick={() => state.toggleItem(item.id)}
                >
                  <Icon name="x" class="sm" />
                </button>
              </div>
              <AbilityText t={t} thing={item} wearer={wearerOf(owner, setup)} />
              <div class="numbers-fields">
                {questionsOf(owner, item).map(({ name, key }) => (
                  <NumberField
                    key={key}
                    label={t(`ask_${name}`)}
                    value={setup.given[key] ?? usualAnswer(name)}
                    onChange={(value) => {
                      state.given.value = { ...state.given.value, [key]: value };
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  WornItems.displayName = "WornItems";
}
