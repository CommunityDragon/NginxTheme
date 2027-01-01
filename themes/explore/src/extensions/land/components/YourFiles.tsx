// A root's "yours": the visitor's own pins (the details panel's Pin, cd.pins) and recently opened
// folders (cd.recent)

import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../../api";
import { onEvent, PINS_EVENT } from "../../../lib/events";
import { storedList } from "../state/own-files";
import { OwnFile } from "./OwnFile";
import { SectionTabs } from "./SectionTabs";

/** YourFiles's props */
export interface YourFilesProps {
  CD: CDGlobal;
}

/** how many recently opened folders it shows */
const RECENT_SHOWN = 5;

/** a root's "yours": the visitor's pins and recently opened folders, once there are any */
export const YourFiles: FunctionComponent<YourFilesProps> = ({ CD }) => {
  useStoredListsRefresh();
  const [tab, setTab] = useState(-1);
  const pins = storedList(CD, "cd.pins");
  const recent = recentFolders(CD);
  const shownTab = tab < 0 ? firstTab(pins, recent) : tab;
  const shown = shownTab ? recent : pins;
  if (pins.length + recent.length === 0) {
    return null;
  }

  return (
    <section class="mine">
      <h2>{t("land.yours")}</h2>
      <SectionTabs
        label={t("land.yours")}
        tabs={[
          [t("pins.title"), pins.length],
          [t("land.opened"), recent.length],
        ]}
        selected={shownTab}
        onSelect={setTab}
      />
      {shown.length ? (
        <div class="owns" role="tabpanel">
          {shown.map((path) => (
            <OwnFile path={path} game={CD.game} key={path} />
          ))}
        </div>
      ) : (
        <p class="none" role="tabpanel">
          {t(shownTab ? "land.recentNone" : "land.pinsNone")}
        </p>
      )}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  YourFiles.displayName = "YourFiles";
}

/** renders again when the pins or recent folders change, here (PINS_EVENT) or in another tab */
function useStoredListsRefresh() {
  const [, rerender] = useState(0);
  useEffect(() => {
    const refresh = () => rerender((count) => count + 1);
    const onStorage = (event: StorageEvent) => {
      if (event.key === "cd.pins" || event.key === "cd.recent") {
        refresh();
      }
    };
    const stopListening = onEvent(PINS_EVENT, refresh);
    addEventListener("storage", onStorage);
    return () => {
      stopListening();
      removeEventListener("storage", onStorage);
    };
  }, []);
}

/** the recently opened folders but this one: this game's first, then the rest, newest first
 *  within each */
function recentFolders(CD: CDGlobal) {
  const isThisGame = (path: string) => path.split("/")[1] === CD.game;
  const rest = storedList(CD, "cd.recent").filter((path) => path !== CD.pathname);
  const thisGameFirst = [...rest.filter(isThisGame), ...rest.filter((path) => !isThisGame(path))];
  return thisGameFirst.slice(0, RECENT_SHOWN);
}

/** until the visitor picks a tab: pins (0) when there are any, otherwise what they opened (1) */
function firstTab(pins: string[], recent: string[]) {
  return pins.length || !recent.length ? 0 : 1;
}
