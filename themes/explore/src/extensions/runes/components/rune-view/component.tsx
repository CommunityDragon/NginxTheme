// The runes view: reads the paths and runes, keeps the selected path and rune in the hash
// (#8100/8112) and shows the tree beside the selected rune's text.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { ViewError } from "../../../../components/view-error";
import { ViewLoading } from "../../../../components/view-loading";
import { getLocalized, langAttributeOf } from "../../../../lib/localized";
import { ORDER, type Perk, type Style, TINT } from "../../state/perks";
import { RuneDetail } from "../rune-detail";
import { RuneTree } from "../rune-tree";

export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the folder perkstyles.json and perks.json are read from */
  src: string;
}

const parse = () => location.hash.slice(1).split("/").map(Number);

export const RuneView: FunctionComponent<Props> = ({ patch, src }) => {
  const [data, setData] = useState<[Style[], Map<number, Perk>, string] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [[hs = 0, hp = 0], setSel] = useState(parse);
  useEffect(() => {
    Promise.all([
      getLocalized<{ styles: Style[] }>(`${src}perkstyles.json`),
      getLocalized<Perk[]>(`${src}perks.json`),
    ])
      .then(([[s, loc], [p]]) => {
        const st = s.styles
          .filter((x) => x.slots?.length)
          .sort((a, b) => (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99));
        setData([st, new Map(p.map((x) => [x.id, x])), loc]);
      })
      .catch(setErr);
    const f = () => setSel(parse());
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  const go = (s: number, p = 0) => {
    history.replaceState(null, "", `#${s}${p ? `/${p}` : ""}`);
    setSel([s, p]);
  };
  if (err) return <ViewError error={err} />;
  if (!data) return <ViewLoading />;
  const [styles, perks, loc] = data;
  // the files actually read (the UI language's folder for default/), and their language
  const at = src.replace("/global/default/", `/global/${loc}/`);
  const lang = langAttributeOf(loc);
  const st = styles.find((s) => s.id === hs) || styles[0];
  if (!st) return <ViewError error={null} />;
  const rows = st.slots.filter((s) => s.type !== "kStatMod");
  const all = rows.flatMap((r) => r.perks);
  const sel = all.includes(hp) ? hp : all[0];
  const pk = perks.get(sel);
  const label = rows.find((r) => r.perks.includes(sel))?.slotLabel;
  return (
    <div class="rune-view" lang={lang} style={{ "--sc": TINT[st.id] || "var(--g)" }}>
      <RuneTree
        patch={patch}
        styles={styles}
        current={st}
        rows={rows}
        perks={perks}
        selected={sel}
        onPick={go}
      />
      {pk && <RuneDetail patch={patch} perk={pk} label={label} at={at} />}
    </div>
  );
};

if (import.meta.env.MODE === "development") RuneView.displayName = "RuneView";
