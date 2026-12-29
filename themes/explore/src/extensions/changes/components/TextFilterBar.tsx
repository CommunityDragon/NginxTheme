// What narrows the texts down: what they are about, and whether they are new, changed or removed. Its rows
// are as high before the texts are there.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { isInRow, toMiddle } from "../../../lib/scroll-row";
import { EVERY_TEXT } from "../state/address";
import type { Changes } from "../state/changes";
import { TEXT_GROUPS, type TextGroup } from "../state/text-keys";
import { TEXT_FATES } from "../state/texts";

/** TextFilterBar's props */
export interface TextFilterBarProps {
  t: Translate;
  changes: Changes;
}

/** groups that the page of a patch has a word for already */
const TITLES: Partial<Record<TextGroup, string>> = {
  champions: "changed_champions",
  items: "changed_items",
  runes: "changed_runes",
  unnamed: "unnamed",
};

export const groupTitle = (group: TextGroup, t: Translate) => t(TITLES[group] ?? `group_${group}`);

/** a row for each filter; a second press on what is picked shows all again */
export const TextFilterBar: FunctionComponent<TextFilterBarProps> = ({ t, changes }) => {
  const { texts, narrowTexts } = changes;
  const { group, fate, hasGenerated } = changes.picks.value.texts ?? EVERY_TEXT;
  const isThere = texts.status.value === "done";
  const { groups, fates, generated } = texts.shown.value;
  const numberOf = (count = 0) => (isThere ? count : undefined);

  const row = useRef<HTMLDivElement>(null);
  // a link can start with one that is out of sight on a phone
  useLayoutEffect(() => {
    const chip = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row.current && chip && !isInRow(row.current, chip)) {
      toMiddle(row.current, chip);
    }
  }, [group, isThere]);

  return (
    <>
      <div class="changes-jumps" ref={row}>
        {TEXT_GROUPS.map((id) => (
          <Chip
            key={id}
            title={groupTitle(id, t)}
            count={numberOf(groups.get(id))}
            isPicked={id === group}
            onPick={() => narrowTexts({ group: id === group ? "" : id })}
          />
        ))}
      </div>
      <div class="changes-jumps">
        {TEXT_FATES.map((id) => (
          <Chip
            key={id}
            class={`changes-fate is-${id}`}
            title={t(id)}
            count={numberOf(fates.get(id))}
            isPicked={id === fate}
            onPick={() => narrowTexts({ fate: id === fate ? "" : id })}
          />
        ))}
        <Chip
          title={t("generated")}
          count={numberOf(generated)}
          isPicked={hasGenerated}
          onPick={() => narrowTexts({ hasGenerated: !hasGenerated })}
        />
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  TextFilterBar.displayName = "TextFilterBar";
}

/** Chip's props */
interface ChipProps {
  title: string;
  /** undefined until the texts are there */
  count: number | undefined;
  isPicked: boolean;
  onPick: () => void;
  class?: string;
}

/** it stays, greyed out, when it would leave nothing */
function Chip({ title, count, isPicked, onPick, class: className }: ChipProps) {
  return (
    <button
      type="button"
      class={className ? `chip ${className}` : "chip"}
      aria-pressed={isPicked}
      disabled={!count && !isPicked}
      onClick={onPick}
    >
      {title} <span class="num">{count?.toLocaleString(window.CD.lang)}</span>
    </button>
  );
}
