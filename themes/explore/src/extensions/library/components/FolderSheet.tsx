// The sheet of a folder: the buttons of the bar over its list, when they are more than two (boot/crumbs.ts). They stay
// in the bar, out of sight, and a press here presses them.
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { LibraryCard } from "../../../components/LibraryGroups";
import { Tearsheet } from "../../../components/Tearsheet";
import type { SheetSwitch } from "../../../lib/sheet-switch";
import { leaveFor } from "../state/leave";

/** FolderSheet's props */
export interface FolderSheetProps {
  sheet: SheetSwitch;
}

/** what there is to see of the folder, and its files */
export const FolderSheet: FunctionComponent<FolderSheetProps> = ({ sheet }) => (
  <Tearsheet
    label={t("details.folder")}
    size="narrow"
    isOpen={sheet.isOpen.value}
    onClose={sheet.close}
  >
    <Groups close={sheet.close} />
  </Tearsheet>
);

if (import.meta.env.MODE === "development") {
  FolderSheet.displayName = "FolderSheet";
}

const inBar = (id: string) => document.getElementById(id);

function Groups({ close }: { close: () => void }) {
  const offers = [
    ...document.querySelectorAll<HTMLAnchorElement>('.pathbar .is-offer[data-opens=""]'),
  ];
  const json = inBar("jsonA") as HTMLAnchorElement;
  /** it says by itself what it did */
  const press = (id: string) => () => {
    inBar(id)?.click();
    close();
  };
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: for the links in it
    <div class="library" onClick={leaveFor}>
      {offers.length > 0 && (
        <LibraryCard group="watch">
          {offers.map(({ href, textContent }) => (
            <a key={href} href={href}>
              {textContent}
            </a>
          ))}
        </LibraryCard>
      )}
      <LibraryCard group="files">
        <button type="button" onClick={press("copyBtn")}>
          {t("list.copy")}
        </button>
        <a href={json.href}>{t("list.openJson")}</a>
        {!inBar("zipA")?.hidden && (
          <button type="button" onClick={press("zipA")}>
            {t("details.folderZip")}
          </button>
        )}
      </LibraryCard>
    </div>
  );
}
