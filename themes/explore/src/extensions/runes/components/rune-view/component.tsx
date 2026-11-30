// The runes view: reads the paths and runes, keeps the selected path and rune in the hash
// (#8100/8112) and shows the tree beside the selected rune's text.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { ViewError } from "../../../../components/view-error";
import { ViewLoading } from "../../../../components/view-loading";
import { getLocalized, langAttributeOf } from "../../../../lib/localized";
import { PATH_ORDER, PATH_TINTS, type Perk, type Style } from "../../state/perks";
import { RuneDetail } from "../rune-detail";
import { RuneTree } from "../rune-tree";

/** RuneView's props */
export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the folder perkstyles.json and perks.json are read from */
  src: string;
}

/** [path id, rune id] from the hash (#8100/8112) */
const readHash = () => location.hash.slice(1).split("/").map(Number);

/** loads the runes and shows the tree beside the selected rune */
export const RuneView: FunctionComponent<Props> = ({ patch, src }) => {
  const [data, setData] = useState<[Style[], Map<number, Perk>, string] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [[hashPath = 0, hashRune = 0], setSelection] = useState(readHash);
  useEffect(() => {
    Promise.all([
      getLocalized<{ styles: Style[] }>(`${src}perkstyles.json`),
      getLocalized<Perk[]>(`${src}perks.json`),
    ])
      .then(([[styleData, locale], [perkList]]) => {
        const paths = styleData.styles
          .filter((path) => path.slots?.length)
          .sort(
            (a, b) => (PATH_ORDER.indexOf(a.id) + 1 || 99) - (PATH_ORDER.indexOf(b.id) + 1 || 99),
          );
        setData([paths, new Map(perkList.map((perk) => [perk.id, perk])), locale]);
      })
      .catch(setError);
    const onHashChange = () => setSelection(readHash());
    addEventListener("hashchange", onHashChange);
    return () => removeEventListener("hashchange", onHashChange);
  }, []);
  const pick = (pathId: number, runeId = 0) => {
    history.replaceState(null, "", `#${pathId}${runeId ? `/${runeId}` : ""}`);
    setSelection([pathId, runeId]);
  };
  if (error) return <ViewError error={error} />;
  if (!data) return <ViewLoading />;
  const [styles, perks, locale] = data;
  // the files actually read (the UI language's folder for default/), and their language
  const readFrom = src.replace("/global/default/", `/global/${locale}/`);
  const lang = langAttributeOf(locale);
  const current = styles.find((path) => path.id === hashPath) || styles[0];
  if (!current) return <ViewError error={null} />;
  const rows = current.slots.filter((slot) => slot.type !== "kStatMod");
  const all = rows.flatMap((slot) => slot.perks);
  const selected = all.includes(hashRune) ? hashRune : all[0];
  const perk = perks.get(selected);
  const label = rows.find((slot) => slot.perks.includes(selected))?.slotLabel;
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

if (import.meta.env.MODE === "development") RuneView.displayName = "RuneView";
