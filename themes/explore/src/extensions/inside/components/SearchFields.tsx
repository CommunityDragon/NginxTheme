// The text field, and under it what narrows the search: the path, the case and the patch.
import type { FunctionComponent } from "preact";
import { FilterSelect } from "../../../components/FilterSelect";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { channelsOf, examplesOf, placesOf } from "../state/places";
import { type Search, searchOn } from "../state/search";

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
  const [game, channel] = search.patch.split("/");
  const channels = channelsOf(game);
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
        {channels.length > 1 ? (
          <nav class="segmented-control inside-fields__patch" aria-label={t("patch")}>
            {channels.map((name) => (
              <a
                href={searchOn(`${game}/${name}`, query)}
                class={name === channel ? "on" : ""}
                aria-current={name === channel ? "true" : undefined}
              >
                {name}
              </a>
            ))}
          </nav>
        ) : (
          <FilterSelect
            label={t("lookIn")}
            choices={Object.entries(placesOf(game)).map(([place, path]) => ({
              id: path,
              name: t(`in_${place}`),
            }))}
            picked={query.path.trim()}
            onPick={(path) => search.ask({ path })}
            isAlwaysPicked
          />
        )}
      </div>
    </form>
  );
};

if (import.meta.env.MODE === "development") {
  SearchFields.displayName = "SearchFields";
}
