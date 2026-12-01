// The language picker: every built language, each under its own name.
import type { FunctionComponent } from "preact";
import { LANGUAGES, languageName } from "../state/languages";

/** LanguageSelect's props */
export interface LanguageSelectProps {
  /** the current language tag */
  value: string;
  /** its accessible name */
  label: string;
  /** called with the picked tag */
  onPick: (tag: string) => void;
}

/** a select of every language, each in its own name */
export const LanguageSelect: FunctionComponent<LanguageSelectProps> = ({
  value,
  label,
  onPick,
}) => (
  <select
    class="language-select"
    aria-label={label}
    value={value}
    onChange={(e) => onPick((e.target as HTMLSelectElement).value)}
  >
    {LANGUAGES.map((tag) => (
      <option value={tag} lang={tag}>
        {languageName(tag)}
      </option>
    ))}
  </select>
);

if (import.meta.env.MODE === "development") {
  LanguageSelect.displayName = "LanguageSelect";
}
