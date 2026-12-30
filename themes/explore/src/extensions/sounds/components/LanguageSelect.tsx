// The language of the voices, by the languages' own names.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { languageName } from "../../../lib/language-name";

/** LanguageSelect's props */
export interface LanguageSelectProps {
  t: Translate;
  /** Riot's locales, empty until they are known */
  languages: string[];
  picked: string;
  onPick: (language: string) => void;
}

/** as wide before the languages are there */
export const LanguageSelect: FunctionComponent<LanguageSelectProps> = (props) => {
  const { t, languages, picked, onPick } = props;
  return (
    <span class="chip sounds-header__language">
      <Icon name="globe" class="sm" />
      <select
        aria-label={t("language")}
        title={t("language")}
        value={picked}
        disabled={languages.length === 0}
        onChange={(e) => onPick(e.currentTarget.value)}
      >
        {languages.map((language) => (
          <option key={language} value={language}>
            {languageName(language)}
          </option>
        ))}
      </select>
      <Icon name="down" class="sm" />
    </span>
  );
};

if (import.meta.env.MODE === "development") {
  LanguageSelect.displayName = "LanguageSelect";
}
