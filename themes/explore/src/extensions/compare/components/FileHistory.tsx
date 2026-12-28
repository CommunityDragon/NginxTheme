// The patches in which the file changed, each a link to what is different there.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { Compare } from "../state/compare";
import type { Touch } from "../state/history";

/** FileHistory's props */
export interface FileHistoryProps {
  t: Translate;
  compare: Compare;
}

/** a row to scroll through, as high before the patches are there; nothing for games without them */
export const FileHistory: FunctionComponent<FileHistoryProps> = ({ t, compare }) => {
  const { history, hasHistory, after } = compare;
  const list = useRef<HTMLDivElement>(null);
  const touches = history.value?.touches;

  useEffect(() => {
    const shown = list.current?.querySelector<HTMLElement>("[aria-current]");
    if (list.current && shown) {
      list.current.scrollLeft = shown.offsetLeft - list.current.clientWidth / 2;
    }
  }, [touches]);

  if (!hasHistory) {
    return null;
  }
  return (
    <div class="compare-history">
      {touches?.length === 0 && <p>{t("untouched", { patch: history.value?.since ?? "" })}</p>}
      {touches && touches.length > 0 && (
        <>
          <p>{t("touched", { n: touches.length })}</p>
          <div class="compare-history__patches" ref={list}>
            {touches.map((touch) => (
              <a
                key={`${touch.patch}${touch.fate}`}
                class={`chip is-${touch.fate}`}
                href={touch.href}
                title={titleOf(touch, t)}
                aria-current={touch.patch === after.value ? "page" : undefined}
              >
                {touch.patch === "pbe" ? "PBE" : touch.patch}
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  FileHistory.displayName = "FileHistory";
}

/** "Moved, was game/old.bin"; nothing for a plain change */
function titleOf({ fate, from, to }: Touch, t: Translate) {
  if (fate === "changed") {
    return;
  }
  const where = (from && t("from", { path: from })) || (to && t("became", { path: to }));
  return where ? `${t(fate)}, ${where}` : t(fate);
}
