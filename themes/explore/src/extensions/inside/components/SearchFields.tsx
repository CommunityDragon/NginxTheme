// The text field, and under it what narrows the search: the path and the case.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { examplesOf } from "../state/places";
import type { Search } from "../state/search";

/** SearchFields's props */
export interface SearchFieldsProps {
  /** the extension's strings */
  t: Translate;
  /** the page's search */
  search: Search;
}

/** the search's fields; typing searches after a short pause, Enter at once */
export const SearchFields: FunctionComponent<SearchFieldsProps> = ({ t, search }) => {
  const query = search.query.value;
  const [game] = search.patch.split("/");
  const find = t("find", { example: examplesOf(game, t)[1] });

  return (
    <form
      class="inside-fields"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        search.ask({});
      }}
    >
      <label class="filter lg inside-fields__text">
        <Icon name="search" />
        <input
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck={false}
          maxLength={200}
          placeholder={find}
          aria-label={find}
          value={query.text}
          onInput={(e) => search.ask({ text: e.currentTarget.value }, true)}
        />
        <kbd>/</kbd>
      </label>
      <div class="inside-fields__options">
        <label class="filter lg inside-fields__path">
          <Icon name="folder" class="sm" />
          <input
            type="search"
            enterkeyhint="search"
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            spellcheck={false}
            maxLength={200}
            placeholder={t("path")}
            aria-label={t("path")}
            value={query.path}
            onInput={(e) => search.ask({ path: e.currentTarget.value }, true)}
          />
        </label>
        <button
          type="button"
          class="inside-fields__case"
          aria-pressed={query.isExact}
          aria-label={t("case")}
          title={t("case")}
          onClick={() => search.ask({ isExact: !query.isExact })}
        >
          Aa
        </button>
      </div>
    </form>
  );
};

if (import.meta.env.MODE === "development") {
  SearchFields.displayName = "SearchFields";
}
