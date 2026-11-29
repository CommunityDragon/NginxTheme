import type { ComponentChildren, FunctionComponent } from "preact";

export interface Props {
  /** the setting's name */
  label: string;
  /** a line under the name */
  description?: string;
  /** the row holds a switch: it is a <label>, so the whole row toggles it, not only the switch */
  toggles?: boolean;
  /** the control, on the right */
  children: ComponentChildren;
}

export const SettingsRow: FunctionComponent<Props> = ({
  label,
  description,
  toggles,
  children,
}) => {
  const R = toggles ? "label" : "div";
  return (
    <R class={toggles ? "settings-row settings-row--switch" : "settings-row"}>
      <div>
        <div class="settings-row__label">{label}</div>
        {description && <div class="settings-row__description">{description}</div>}
      </div>
      <div>{children}</div>
    </R>
  );
};
if (import.meta.env.MODE === "development") SettingsRow.displayName = "SettingsRow";
