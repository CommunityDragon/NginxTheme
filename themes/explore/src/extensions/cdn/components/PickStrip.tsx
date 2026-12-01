// The strip of pictures to pick the endpoint's main parameter from.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Param, Values } from "../state/endpoints";
import { optionImage, optionLabel, optionsOf } from "../state/values";

/** PickStrip's props */
export interface PickStripProps {
  /** the extension's strings */
  t: Translate;
  /** the parameter it picks */
  param: Param;
  /** the values picked */
  values: Values;
}

/** pictures to pick the endpoint's main parameter from (data-set: the click is in index.tsx) */
export const PickStrip: FunctionComponent<PickStripProps> = ({ t, param, values }) => (
  <div class="cdn-picks">
    <div class="cdn-picks__label">
      {param === "skin"
        ? t("skins", { c: values.champion })
        : t(param === "id" ? "icons" : param === "ability" ? "abilities" : "champions")}
      <small>{t("pick")}</small>
    </div>
    <div class="cdn-picks__strip">
      {optionsOf(values, param).map((option) => (
        <button
          type="button"
          class={values[param] === option ? "on" : ""}
          data-set={`${param}=${option}`}
          aria-pressed={values[param] === option}
          aria-label={`${t(`p_${param}`)} ${option}`}
        >
          <img loading="lazy" src={optionImage(values, param, option)} alt="" />
          {optionLabel(param, option)}
        </button>
      ))}
    </div>
  </div>
);

if (import.meta.env.MODE === "development") PickStrip.displayName = "PickStrip";
