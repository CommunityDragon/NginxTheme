import type { FunctionComponent } from "preact";
import type { Translate } from "../../../../lib/dict";
import { OPTIONS, type Param, type Values } from "../../state/endpoints";
import { optionImage, optionLabel, optionsOf } from "../../state/values";

export interface Props {
  /** the extension's strings */
  t: Translate;
  /** the parameter the popover changes */
  param: Param;
  /** the values picked */
  values: Values;
}

/** the parameter popover's content: patches as a list, the rest as a grid of pictures */
export const ParameterMenu: FunctionComponent<Props> = ({ t, param, values }) =>
  param === "patch" ? (
    <>
      <div class="lbl">{t("p_patch")}</div>
      {OPTIONS.patch.map((o) => (
        <a
          // biome-ignore lint/a11y/useValidAnchor: a menu item in the popover's link style; the click sets the value
          href="#"
          class={values.patch === o ? "on" : ""}
          data-set={`patch=${o}`}
        >
          <span class="tx">
            {o}
            <small>{t(o === "latest" ? "latest" : "fixed")}</small>
          </span>
        </a>
      ))}
    </>
  ) : (
    <>
      <div class="lbl">{t(`p_${param}`)}</div>
      <div class="cdn-picker__options">
        {optionsOf(values, param).map((o) => (
          // biome-ignore lint/a11y/useValidAnchor: as above
          <a href="#" class={values[param] === o ? "on" : ""} data-set={`${param}=${o}`}>
            <img loading="lazy" src={optionImage(values, param, o)} alt="" />
            {optionLabel(param, o)}
          </a>
        ))}
      </div>
    </>
  );

if (import.meta.env.MODE === "development") ParameterMenu.displayName = "ParameterMenu";
