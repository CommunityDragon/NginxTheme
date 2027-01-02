// The field that finds everything by its name, and beside it the kind of things that shows.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { ListFilters } from "../../../components/ListFilters";
import type { Translate } from "../../../lib/dict";
import { PATTERNS, START } from "../state/address";
import type { ShortLinksState } from "../state/short-links";
import { kindName } from "./words";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: ShortLinksState;
}

/** Enter opens what fits best; a keyboard is ready for the name when the page starts */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const { kind, key } = state.picks.peek();
    if (kind === START && key === "" && matchMedia("(pointer: fine)").matches) {
      form.current?.querySelector("input")?.focus({ preventScroll: true });
    }
  }, []);

  const list = state.list.value;
  return (
    <form
      ref={form}
      class="link-search"
      role="search"
      onFocusCapture={state.wantAll}
      onSubmit={(e) => {
        e.preventDefault();
        state.enter();
      }}
    >
      <ListFilters
        state={state}
        find={t("find")}
        filters={[
          {
            id: "kind",
            label: t("kinds_label"),
            choices: state.listNames.map((id) => ({ id, name: kindName(t, state.facts, id) })),
            picked: list === START || list === PATTERNS ? [] : [list],
            onPick: ([kind = START]) => state.pick({ kind, key: "" }),
          },
        ]}
      />
    </form>
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}
