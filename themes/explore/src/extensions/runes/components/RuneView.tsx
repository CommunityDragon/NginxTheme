// The runes view: reads the paths and runes, keeps the selected path and rune in the address
// (#8100/8112) and shows the tree beside the selected rune's text.

import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { ViewError } from "../../../components/ViewError";
import { ViewLoading } from "../../../components/ViewLoading";
import { getLocalized, langAttributeOf } from "../../../lib/localized";
import { pageAddress } from "../../../lib/page-address";
import { PATH_ORDER, PATH_TINTS, type Perk, type Style } from "../state/perks";
import { RuneDetail } from "./RuneDetail";
import { RuneTree } from "./RuneTree";

/** RuneView's props */
export interface RuneViewProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the folder perkstyles.json and perks.json are read from */
  src: string;
}

/** the paths, sorted; the runes by id; and the Riot locale they were read in */
type RuneData = [Style[], Map<number, Perk>, string];

/** a path missing from PATH_ORDER sorts after the listed ones */
const UNLISTED_PATH_RANK = 99;

/** loads the runes and shows the tree beside the selected rune */
export const RuneView: FunctionComponent<RuneViewProps> = ({ patch, src }) => {
  const { data, error } = useRuneData(src);
  const [[hashPath = 0, hashRune = 0], pick] = useHashSelection();
  if (error) {
    return <ViewError error={error} folder={src} />;
  }
  if (!data) {
    return <ViewLoading />;
  }

  const [styles, perks, locale] = data;
  const current = styles.find((path) => path.id === hashPath) || styles[0];
  if (!current) {
    return <ViewError error={null} folder={src} />;
  }

  const { rows, selected, label } = runeSelection(current, hashRune);
  const perk = perks.get(selected);
  // the files actually read (the UI language's folder for default/), and their language
  const readFrom = src.replace("/global/default/", `/global/${locale}/`);
  const lang = langAttributeOf(locale);
  return (
    <div class="rune-view" lang={lang} style={{ "--sc": PATH_TINTS[current.id] || "var(--g)" }}>
      <RuneTree
        patch={patch}
        styles={styles}
        current={current}
        rows={rows}
        perks={perks}
        selected={selected}
        onPick={pick}
      />
      {perk && <RuneDetail patch={patch} perk={perk} label={label} readFrom={readFrom} />}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  RuneView.displayName = "RuneView";
}

/** the paths and runes read from src, or the error reading them */
function useRuneData(src: string) {
  const [data, setData] = useState<RuneData | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    Promise.all([
      getLocalized<Style[] | { styles: Style[] }>(`${src}perkstyles.json`),
      getLocalized<Perk[]>(`${src}perks.json`),
    ])
      .then(([[styleData, locale], [perkList]]) => {
        const runesById = new Map(perkList.map((perk) => [perk.id, perk]));
        // patch 8.1 has the bare list
        const styles = Array.isArray(styleData) ? styleData : styleData.styles;
        setData([orderedPaths(styles), runesById, locale]);
      })
      .catch(setError);
  }, []);
  return { data, error };
}

/** the paths that have rune slots, in PATH_ORDER */
function orderedPaths(styles: Style[]) {
  return styles.filter((path) => path.slots?.length).sort((a, b) => pathRank(a) - pathRank(b));
}

/** a path's place in PATH_ORDER, from 1 */
function pathRank(path: Style) {
  const index = PATH_ORDER.indexOf(path.id);
  return index === -1 ? UNLISTED_PATH_RANK : index + 1;
}

/** the [path id, rune id] in the hash, following its changes, and a pick that puts them there */
function useHashSelection() {
  const [selection, setSelection] = useState(readHash);
  useEffect(() => {
    const onMove = () => setSelection(readHash());
    addEventListener("popstate", onMove);
    return () => removeEventListener("popstate", onMove);
  }, []);

  const pick = (pathId: number, runeId = 0) => {
    const runePart = runeId ? `/${runeId}` : "";
    pageAddress.write(`#${pathId}${runePart}`);
    setSelection([pathId, runeId]);
  };
  return [selection, pick] as const;
}

/** [path id, rune id] from the hash (#8100/8112) */
function readHash() {
  return pageAddress.now().hash.slice(1).split("/").map(Number);
}

/** the path's rune rows (stat shards left out), the selected rune (the hash's when the path has
 *  it, else its first) and the label of the row it is in */
function runeSelection(current: Style, hashRune: number) {
  const rows = current.slots.filter((slot) => slot.type !== "kStatMod");
  const runeIds = rows.flatMap((slot) => slot.perks);
  const selected = runeIds.includes(hashRune) ? hashRune : runeIds[0];
  const label = rows.find((slot) => slot.perks.includes(selected))?.slotLabel;
  return { rows, selected, label };
}
