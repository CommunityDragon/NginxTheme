// What the added extensions show at the top of the details panel: one block, with a tab for each
// that has something to say about the chosen file or the folder. Only the open tab takes room, so
// the file's own panel stays near however many were added.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { PageExt } from "../../../api";
import { Kit } from "../kit/Kit";
import { KitIcon } from "../kit/KitIcon";
import type { PageFacts } from "../sandbox/page-facts";
import { sessions } from "../sandbox/running";
import { storePageUrl } from "../state/address";
import { textIn } from "../state/entry";
import { roomOf, saveRoom } from "../state/reserved";
import { ExtensionIcon } from "./ExtensionIcon";
import { SmoothHeight } from "./SmoothHeight";
import { TestMark } from "./TestMark";
import { useTogether, useWait } from "./use-wait";

export interface DetailsBlockProps {
  ext: PageExt;
  facts: PageFacts;
}

const PLACE = "details.top";
const LAST_TAB = "tab";

export const DetailsBlock: FunctionComponent<DetailsBlockProps> = ({ ext, facts }) => {
  const [openTab, setOpenTab] = useState(() => ext.storage.get(LAST_TAB) ?? "");
  const isWaiting = useWait(PLACE);
  const isShown = useTogether(PLACE, openTab, isWaiting);
  const shown = sessions.value.filter((session) => isShown && session.treeOf(PLACE).value?.length);
  const open = shown.find((session) => session.entry.id === openTab) ?? shown[0];
  // what it takes now is what it takes the next time
  const isSettled = !isWaiting || open?.entry.id === openTab;
  const kind = facts.hasSelection.value ? "file" : "folder";

  const pick = (id: string) => {
    setOpenTab(id);
    ext.storage.set(LAST_TAB, id);
  };
  return (
    <SmoothHeight
      reserved={isSettled ? 0 : roomOf(ext.CD, kind)}
      onHeight={(height) => isSettled && saveRoom(ext.CD, kind, height)}
    >
      {open && (
        <section class="added-block" aria-label={ext.t("title")}>
          <header>
            <div role="tablist">
              {shown.map(({ entry, host }) => (
                <button
                  type="button"
                  role="tab"
                  key={entry.id}
                  class={entry.id === open.entry.id ? "is-open" : ""}
                  aria-selected={entry.id === open.entry.id}
                  title={textIn(entry.name)}
                  onClick={() => pick(entry.id)}
                >
                  <ExtensionIcon entry={entry} host={host} size={18} />
                  <span>{textIn(entry.name)}</span>
                </button>
              ))}
            </div>
            <TestMark ext={ext} session={open} />
            <a
              class="added-block__about"
              href={storePageUrl({ id: open.entry.id })}
              aria-label={ext.t("aboutThis")}
              title={ext.t("aboutThis")}
            >
              <KitIcon name="info" class="sm" />
            </a>
          </header>
          <div class="kit" role="tabpanel" key={open.entry.id}>
            <Kit nodes={open.treeOf(PLACE).value ?? []} session={open} />
          </div>
        </section>
      )}
    </SmoothHeight>
  );
};

if (import.meta.env.MODE === "development") {
  DetailsBlock.displayName = "DetailsBlock";
}
