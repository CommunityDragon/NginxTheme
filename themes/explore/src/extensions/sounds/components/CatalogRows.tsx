// All lists of a version under their headings, for the side column and for the list a phone opens instead.
import type { FunctionComponent } from "preact";
import { useEffect } from "preact/hooks";
import { InnerLink } from "../../../components/InnerLink";
import { RowsInSight } from "../../../components/RowsInSight";
import type { Translate } from "../../../lib/dict";
import { folded } from "../../../lib/fold";
import { soundListUrl } from "../../../lib/sounds-url";
import type { Catalog } from "../state/catalog";
import type { Entry } from "../state/games";

/** CatalogRows' props */
export interface CatalogRowsProps {
  t: Translate;
  catalog: Catalog;
  /** what is typed in the filter over them */
  word: string;
  onPick: (id: string) => void;
}

/** as high as styles/side-views.css has a row, with a finger and without */
const ROW = matchMedia("(pointer: coarse)").matches ? 44 : 38;

/** a part per group, open when something in it is picked or looked for */
export const CatalogRows: FunctionComponent<CatalogRowsProps> = (props) => {
  const { t, catalog, word, onPick } = props;
  const entries = catalog.names.value?.entries ?? [];
  const picked = catalog.entry.value;
  const looked = folded(word.trim());
  const inGroups = (isFound: (entry: Entry) => boolean) =>
    catalog.groupNames
      .map((group) => ({
        group,
        found: inOrder(entries.filter((entry) => entry.group === group && isFound(entry))),
      }))
      .filter(({ found }) => found.length > 0);
  const own = inGroups((entry) => fits(entry, looked));
  const isNowhere = own.length === 0 && looked !== "";
  useEffect(() => {
    if (isNowhere) {
      catalog.searchFurther();
    }
  }, [isNowhere, catalog]);

  // only when nothing is called so in the reader's language: what is found does not move
  const everyName = isNowhere ? catalog.everyName.value : undefined;
  const groups = isNowhere ? inGroups(({ id }) => hasWord(everyName?.get(id) ?? [], looked)) : own;
  if (groups.length === 0) {
    const isLooking = isNowhere && !everyName;
    return (
      <p class="sounds-side__note" aria-busy={isLooking}>
        {isLooking ? "" : t("noList")}
      </p>
    );
  }

  return groups.map(({ group, found }) => (
    <details
      key={`${group}/${looked !== ""}`}
      class="sounds-side__group"
      open={looked !== "" || group === (picked?.group ?? groups[0].group)}
    >
      <summary>
        {t(`g_${group}`)} <span class="num">{found.length.toLocaleString(window.CD.lang)}</span>
      </summary>
      <RowsInSight
        things={found}
        keyOf={({ id }) => id}
        rowHeight={() => ROW}
        picked={found.findIndex(({ id }) => id === picked?.id)}
      >
        {(entry) => (
          <Row
            version={catalog.version}
            entry={entry}
            isPicked={entry.id === picked?.id}
            onPick={onPick}
          />
        )}
      </RowsInSight>
    </details>
  ));
};

if (import.meta.env.MODE === "development") {
  CatalogRows.displayName = "CatalogRows";
}

const { compare } = new Intl.Collator(window.CD.lang, { numeric: true });

const inOrder = (entries: Entry[]) => entries.sort((a, b) => compare(a.name, b.name));

const hasWord = (names: string[], word: string) =>
  names.some((name) => folded(name).includes(word));

/** in the name, or in the makers' name */
const fits = ({ name, id, search = [] }: Entry, word: string) =>
  word === "" ||
  hasWord([name, ...search], word) ||
  id.toLowerCase().includes(word.replaceAll(" ", ""));

/** Row's props */
interface RowProps {
  version: string;
  entry: Entry;
  isPicked: boolean;
  onPick: (id: string) => void;
}

function Row({ version, entry, isPicked, onPick }: RowProps) {
  const { id, name, lang, picture, look } = entry;
  return (
    <InnerLink
      href={soundListUrl(version, id)}
      onPick={() => onPick(id)}
      class={isPicked ? "side-list__item on" : "side-list__item"}
      isCurrent={isPicked}
      lang={lang}
    >
      {picture && (
        <span class={look ? `side-picture ${look}` : "side-picture"}>
          <img src={picture} alt="" width={26} height={26} loading="lazy" />
        </span>
      )}
      <span class="side-list__text">{name}</span>
    </InnerLink>
  );
}
