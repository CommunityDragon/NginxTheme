// The parts of the page with how much is in each, to jump to: a big patch is a long page.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { PatchChanges } from "../state/files";
import { goneThings } from "../state/fitting";
import { isTopKind, titleKey } from "../state/other-games";

/** JumpBar's props */
export interface JumpBarProps {
  t: Translate;
  game: string;
  patch?: PatchChanges;
}

/** a part of the page: its element's id, what it is called and how much is in it */
interface Part {
  id: string;
  label: string;
  count: number;
}

/** a row of buttons, as high before the patch is there */
export const JumpBar: FunctionComponent<JumpBarProps> = ({ t, game, patch }) => (
  <div class="changes-jumps">
    {patch &&
      partsOf(patch, game, t).map(({ id, label, count }) => (
        <button
          key={id}
          type="button"
          class="chip"
          onClick={() => document.getElementById(id)?.scrollIntoView({ block: "start" })}
        >
          {label} <span class="num">{count.toLocaleString(window.CD.lang)}</span>
        </button>
      ))}
  </div>
);

if (import.meta.env.MODE === "development") {
  JumpBar.displayName = "JumpBar";
}

/** in the page's order */
function partsOf(patch: PatchChanges, game: string, t: Translate): Part[] {
  const added = patch.new
    .filter(({ list }) => list.length > 0)
    .map(({ kind, list }) => ({
      kind,
      id: `new-${kind}`,
      label: t(titleKey("new", game, kind)),
      count: list.length,
    }));
  const changed = patch.numbers.map(({ kind, entries }) => ({
    id: `changed-${kind}`,
    label: t(titleKey("changed", game, kind)),
    count: entries.length,
  }));

  const gone = goneThings(patch).length;
  const { files } = patch;
  const fileCount = files ? files.added + files.changed + files.moved + files.removed : 0;
  return [
    ...added.filter(({ kind }) => isTopKind(game, kind)),
    ...changed,
    ...added.filter(({ kind }) => !isTopKind(game, kind)),
    ...(gone ? [{ id: "gone", label: t("removed"), count: gone }] : []),
    ...(files ? [{ id: "files-changed", label: t("files"), count: fileCount }] : []),
  ];
}
