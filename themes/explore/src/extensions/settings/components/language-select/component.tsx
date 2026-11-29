import type { FunctionComponent } from "preact";
import { LANGUAGES, languageName } from "../../state/languages";

export interface Props {
  /** the current language tag */
  value: string;
  /** its accessible name */
  label: string;
  /** called with the picked tag */
  onPick: (tag: string) => void;
}

export const LanguageSelect: FunctionComponent<Props> = ({ value, label, onPick }) => (
  <select
    class="language-select"
    aria-label={label}
    value={value}
    onChange={(e) => onPick((e.target as HTMLSelectElement).value)}
  >
    {LANGUAGES.map((l) => (
      <option value={l} lang={l}>
        {languageName(l)}
      </option>
    ))}
  </select>
);
if (import.meta.env.MODE === "development") LanguageSelect.displayName = "LanguageSelect";
