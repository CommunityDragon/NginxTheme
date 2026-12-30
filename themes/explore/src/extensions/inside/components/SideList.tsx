// The side column: parts of the game to look in, and the patches that can be searched.
import { useSignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { useEffect } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { channelsOf, placesOf } from "../state/places";
import { type Search, searchOn } from "../state/search";
import { type Pack, packName, packs } from "../state/service";

/** SideList's props */
export interface SideListProps {
  /** the extension's strings */
  t: Translate;
  /** the page's search */
  search: Search;
  /** aborted when the extension turns off */
  ended: AbortSignal;
}

/** #side: a press on a part puts its path in the path field */
export const SideList: FunctionComponent<SideListProps> = ({ t, search, ended }) => {
  const searchable = useSignal<Record<string, Pack>>({});

  useEffect(() => {
    packs(ended).then(
      (list) => {
        searchable.value = list;
      },
      () => {}, // the versions stay out
    );
  }, []);

  const query = search.query.value;
  const [game] = search.patch.split("/");
  return (
    <>
      <div class="side-list__heading">{t("lookIn")}</div>
      {Object.entries(placesOf(game)).map(([place, path]) => {
        const isCurrent = query.path.trim() === path;
        return (
          <button
            type="button"
            class={isCurrent ? "side-list__item on" : "side-list__item"}
            aria-pressed={isCurrent}
            onClick={() => search.ask({ path })}
          >
            <span class="side-list__text">{t(`in_${place}`)}</span>
          </button>
        );
      })}
      <div class="side-list__heading">{t("patch")}</div>
      {channelsOf(game).map((channel) => {
        const patch = `${game}/${channel}`;
        const isCurrent = patch === search.patch;
        return (
          <a
            class={isCurrent ? "side-list__item on" : "side-list__item"}
            aria-current={isCurrent ? "true" : undefined}
            href={searchOn(patch, query)}
          >
            <span class={channel === "pbe" ? "dot pbe" : "dot"} />
            {channel}
            <span class="v">{searchable.value[packName(patch)]?.patch}</span>
          </a>
        );
      })}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SideList.displayName = "SideList";
}
