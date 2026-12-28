// The settings an added extension has: a switch for yes or no, a field for text and numbers. A
// change is saved for the extension, which starts again with it on the next page.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import type { SettingValue } from "../sandbox/protocol";
import { type Entry, textIn } from "../state/entry";
import { readSettings, writeSetting } from "../state/saved-data";

export interface ExtensionSettingsProps {
  entry: Entry;
}

export const ExtensionSettings: FunctionComponent<ExtensionSettingsProps> = ({ entry }) => {
  const [saved, setSaved] = useState(() => readSettings(entry.id));
  const change = (key: string, value: SettingValue) => {
    writeSetting(entry.id, key, value);
    setSaved({ ...saved, [key]: value });
  };
  return (
    <div class="kit">
      {Object.entries(entry.settings).map(([key, setting]) => {
        const value = saved[key] ?? setting.default;
        const label = textIn(setting.label);
        return typeof value === "boolean" ? (
          <div class="kit-toggle" key={key}>
            <span>{label}</span>
            <ToggleSwitch checked={value} label={label} onToggle={() => change(key, !value)} />
          </div>
        ) : (
          <label class="kit-field" key={key}>
            <span>{label}</span>
            <input
              type={typeof value === "number" ? "number" : "text"}
              value={value}
              onChange={({ currentTarget }) => {
                const typed = currentTarget.value;
                change(key, typeof value === "number" ? Number(typed) : typed);
              }}
            />
          </label>
        );
      })}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ExtensionSettings.displayName = "ExtensionSettings";
}
