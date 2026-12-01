// A row of the sheet: the setting's name and description on the left, its control on the right.
import type { ComponentChildren, FunctionComponent } from "preact";

/** SettingsRow's props */
export interface SettingsRowProps {
  /** the setting's name */
  label: string;
  /** a line under the name */
  description?: string;
  /** the row holds a switch: it is a <label>, so the whole row toggles it, not only the switch */
  toggles?: boolean;
  /** the control, on the right */
  children: ComponentChildren;
}

/** a setting's name and description beside its control */
export const SettingsRow: FunctionComponent<SettingsRowProps> = ({
  label,
  description,
  toggles,
  children,
}) => {
  const RowTag = toggles ? "label" : "div";
  return (
    <RowTag class={toggles ? "settings-row settings-row--switch" : "settings-row"}>
      <div>
        <div class="settings-row__label">{label}</div>
        {description && <div class="settings-row__description">{description}</div>}
      </div>
      <div>{children}</div>
    </RowTag>
  );
};

if (import.meta.env.MODE === "development") {
  SettingsRow.displayName = "SettingsRow";
}
