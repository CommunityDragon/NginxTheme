// The field that finds everything, and the version it looks in. It stands still over all pages.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { START } from "../state/address";
import type { ShortLinksState } from "../state/short-links";

/** SearchBar's props */
export interface SearchBarProps {
  t: Translate;
  state: ShortLinksState;
}

/** Enter opens what fits best; a keyboard is ready for the name when the page starts */
export const SearchBar: FunctionComponent<SearchBarProps> = ({ t, state }) => {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (state.picks.peek().kind === START && matchMedia("(pointer: fine)").matches) {
      field.current?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <form
      class="link-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        state.enter();
      }}
    >
      <label class="view-frame__find link-search__field">
        <Icon name="search" />
        <input
          ref={field}
          type="search"
          enterkeyhint="go"
          autocomplete="off"
          spellcheck={false}
          value={state.text.value}
          placeholder={t("find")}
          aria-label={t("find")}
          onFocus={state.wantAll}
          onInput={(e) => state.type(e.currentTarget.value)}
        />
      </label>
      <VersionSelect label={t("version")} state={state} />
    </form>
  );
};

if (import.meta.env.MODE === "development") {
  SearchBar.displayName = "SearchBar";
}
