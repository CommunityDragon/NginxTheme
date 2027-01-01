// The sheet: a tab for each game, and its groups. The page's own game has the version that the page is in.
import GAMES from "virtual:cd-games-names";
import type { FunctionComponent, TargetedMouseEvent } from "preact";
import { useState } from "preact/hooks";
import { t } from "../../../api";
import { LibraryGroups } from "../../../components/LibraryGroups";
import { Tearsheet } from "../../../components/Tearsheet";
import { versionUrl } from "../../../lib/library";
import type { SheetSwitch } from "../../../lib/sheet-switch";

/** LibrarySheet's props */
export interface LibrarySheetProps {
  sheet: SheetSwitch;
  /** of the page: "tft/19.1" */
  version: string;
}

/** it starts with the page's own game each time */
export const LibrarySheet: FunctionComponent<LibrarySheetProps> = ({ sheet, version }) => {
  const [ownGame] = version.split("/");
  const [picked, pick] = useState("");
  const game = picked || ownGame;
  const shown = game === ownGame ? version : `${game}/latest`;

  return (
    <Tearsheet
      label={t("footer.tools")}
      size="short"
      isOpen={sheet.isOpen.value}
      onClose={sheet.close}
      bar={
        <div class="tabs" role="tablist">
          {Object.keys(GAMES).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={id === game}
              class={id === game ? "on" : ""}
              onClick={() => pick(id)}
            >
              {t(`games.${id}Short`)}
            </button>
          ))}
        </div>
      }
    >
      {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: for the links in it */}
      <div onClick={leaveFor}>
        <LibraryGroups
          version={shown}
          more={{
            patches: <a href={versionUrl(`${game}/latest`)}>{t("library.versions")}</a>,
            files: <a href={`/${shown}/`}>{t("library.browse")}</a>,
          }}
        />
      </div>
    </Tearsheet>
  );
};

if (import.meta.env.MODE === "development") {
  LibrarySheet.displayName = "LibrarySheet";
}

/** a link takes the place of the sheet in the history: Back then leads to the page under it, and not to the sheet */
function leaveFor(event: TargetedMouseEvent<HTMLElement>) {
  const link = (event.target as Element).closest("a");
  const isPlain = event.button === 0 && !(event.ctrlKey || event.metaKey || event.shiftKey);
  if (link && isPlain) {
    event.preventDefault();
    window.location.replace(link.href);
  }
}
