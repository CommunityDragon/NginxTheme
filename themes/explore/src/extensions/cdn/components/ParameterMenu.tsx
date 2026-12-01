// The parameter popover's content: the values a parameter can take.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { OPTIONS, type Param, type Values } from "../state/endpoints";
import { optionImage, optionLabel, optionsOf } from "../state/values";

/** ParameterMenu's props */
export interface ParameterMenuProps {
  /** the extension's strings */
  t: Translate;
  /** the parameter the popover changes */
  param: Param;
  /** the values picked */
  values: Values;
}

/** the parameter popover's content: patches as a list, the rest as a grid of pictures */
export const ParameterMenu: FunctionComponent<ParameterMenuProps> = ({ t, param, values }) =>
  param === "patch" ? (
    <>
      <div class="popover-menu__label">{t("p_patch")}</div>
      {OPTIONS.patch.map((option) => (
        <a
          // biome-ignore lint/a11y/useValidAnchor: a menu item in the popover's link style; the click sets the value
          href="#"
          class={values.patch === option ? "on" : ""}
          data-set={`patch=${option}`}
        >
          <span class="tx">
            {option}
            <small>{t(option === "latest" ? "latest" : "fixed")}</small>
          </span>
        </a>
      ))}
    </>
  ) : (
    <>
      <div class="popover-menu__label">{t(`p_${param}`)}</div>
      <div class="cdn-picker__options">
        {optionsOf(values, param).map((option) => (
          // biome-ignore lint/a11y/useValidAnchor: as above
          <a href="#" class={values[param] === option ? "on" : ""} data-set={`${param}=${option}`}>
            <img loading="lazy" src={optionImage(values, param, option)} alt="" />
            {optionLabel(param, option)}
          </a>
        ))}
      </div>
    </>
  );

if (import.meta.env.MODE === "development") {
  ParameterMenu.displayName = "ParameterMenu";
}
