// A root's "yours": the visitor's own pins (the details panel's Pin, cd.pins) and recently opened
// folders (cd.recent)

import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../../core/i18n";
import { onEvent, PINS_EVENT } from "../../../lib/events";
import { storedList } from "../state/own-files";
import { OwnFile } from "./OwnFile";
import { SectionTabs } from "./SectionTabs";

/** YourFiles's props */
export interface YourFilesProps {
  CD: CDGlobal;
}

/** a root's "yours": the visitor's pins and recently opened folders */
export const YourFiles: FunctionComponent<YourFilesProps> = ({ CD }) => {
  const [, rerender] = useState(0);
  const [tab, setTab] = useState(-1);
  useEffect(() => {
    const refresh = () => rerender((count) => count + 1);
    const onStorage = (event: StorageEvent) =>
      (event.key === "cd.pins" || event.key === "cd.recent") && refresh();
    const stopListening = onEvent(PINS_EVENT, refresh);
    addEventListener("storage", onStorage);
    return () => {
      stopListening();
      removeEventListener("storage", onStorage);
    };
  }, []);
  const pins = storedList(CD, "cd.pins");
  // this game's folders first, then the rest, newest first within each
  const isThisGame = (path: string) => path.split("/")[1] === CD.game;
  const rest = storedList(CD, "cd.recent").filter((path) => path !== location.pathname);
  const recent = [...rest.filter(isThisGame), ...rest.filter((path) => !isThisGame(path))].slice(
    0,
    5,
  );
  // until the visitor picks a tab: pins when there are any, otherwise what they opened
  const shownTab = tab < 0 ? (pins.length || !recent.length ? 0 : 1) : tab;
  const shown = shownTab ? recent : pins;
  return (
    <section class="homegrid__section mine">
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

if (import.meta.env.MODE === "development") YourFiles.displayName = "YourFiles";
