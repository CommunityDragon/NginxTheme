// The mock's rune tree: a tab per path, the path's tooltip and its rows of runes, keystones first.
import type { FunctionComponent } from "preact";
import { smallClientPicture } from "../../../lib/game-data";
import { textFromHtml } from "../../../lib/localized";
import { PATH_TINTS, type Perk, type Slot, type Style } from "../state/perks";

/** RuneTree's props */
export interface RuneTreeProps {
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

/** the path tabs and the shown path's rows of runes */
export const RuneTree: FunctionComponent<RuneTreeProps> = (props) => {
  const { styles, current, rows } = props;
  return (
    <div class="rune-tree">
      {/* rst: lang.css drops the CJK and Thai letter-spacing on the path names */}
      <div class="rune-tree__paths rst" role="tablist">
        {styles.map((runePath) => pathTab(runePath, props))}
      </div>
      <p class="rune-tree__tooltip">{textFromHtml(current.tooltip).trim()}</p>
      {rows.map((slot, i) => (
        <div class={`rune-tree__row${i ? "" : " rune-tree__row--keystones"}`}>
          {slot.perks.map((id) => runeButton(id, i === 0, props))}
        </div>
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  RuneTree.displayName = "RuneTree";
}

// plain functions, not components: the same elements as when they were written inline

function pathTab(runePath: Style, { patch, current, onPick }: RuneTreeProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={runePath === current}
      class={`rune-tree__path${runePath === current ? " is-selected" : ""}`}
      style={{ "--sc": PATH_TINTS[runePath.id] || "var(--g)" }}
      title={runePath.name}
      onClick={() => onPick(runePath.id)}
    >
      <img src={smallClientPicture(patch, runePath.iconPath, 160)} alt="" />
      <span>{runePath.name}</span>
    </button>
  );
}

function runeButton(
  id: number,
  keystone: boolean,
  { patch, current, perks, selected, onPick }: RuneTreeProps,
) {
  const perk = perks.get(id);
  return (
    perk && (
      <button
        type="button"
        class={`rune-tree__rune${keystone ? " rune-tree__rune--keystone" : ""}${id === selected ? " is-selected" : ""}`}
        title={perk.name}
        aria-label={perk.name}
        aria-pressed={id === selected}
        onClick={() => onPick(current.id, id)}
      >
        <img src={smallClientPicture(patch, perk.iconPath, 160)} alt="" />
      </button>
    )
  );
}
