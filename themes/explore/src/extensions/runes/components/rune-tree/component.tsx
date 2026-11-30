// The mock's rune tree: a tab per path, the path's tooltip and its rows of runes, keystones first.
import type { FunctionComponent } from "preact";
import { lolGameDataUrl } from "../../../../lib/game-data";
import { textFromHtml } from "../../../../lib/localized";
import { type Perk, type Slot, type Style, TINT } from "../../state/perks";

export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** every path, in tab order */
  styles: Style[];
  /** the path shown */
  current: Style;
  /** its rows of runes, without the stat shards */
  rows: Slot[];
  /** every rune by id */
  perks: Map<number, Perk>;
  /** the selected rune's id */
  selected: number;
  /** picks a path and a rune in it (0: the path's first) */
  onPick: (style: number, perk?: number) => void;
}

export const RuneTree: FunctionComponent<Props> = ({
  patch,
  styles,
  current,
  rows,
  perks,
  selected,
  onPick,
}) => {
  const rune = (id: number, keystone?: boolean) => {
    const p = perks.get(id);
    return (
      p && (
        <button
          type="button"
          class={`rune-tree__rune${keystone ? " rune-tree__rune--keystone" : ""}${id === selected ? " is-selected" : ""}`}
          title={p.name}
          aria-label={p.name}
          aria-pressed={id === selected}
          onClick={() => onPick(current.id, id)}
        >
          <img src={lolGameDataUrl(patch, p.iconPath)} alt="" />
        </button>
      )
    );
  };
  return (
    <div class="rune-tree">
      {/* rst: lang.css drops the CJK and Thai letter-spacing on the path names */}
      <div class="rune-tree__paths rst" role="tablist">
        {styles.map((s) => (
          <button
            type="button"
            role="tab"
            aria-selected={s === current}
            class={`rune-tree__path${s === current ? " is-selected" : ""}`}
            style={{ "--sc": TINT[s.id] || "var(--g)" }}
            title={s.name}
            onClick={() => onPick(s.id)}
          >
            <img src={lolGameDataUrl(patch, s.iconPath)} alt="" />
            <span>{s.name}</span>
          </button>
        ))}
      </div>
      <p class="rune-tree__tooltip">{textFromHtml(current.tooltip).trim()}</p>
      {rows.map((r, i) => (
        <div class={`rune-tree__row${i ? "" : " rune-tree__row--keystones"}`}>
          {r.perks.map((id) => rune(id, !i))}
        </div>
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") RuneTree.displayName = "RuneTree";
