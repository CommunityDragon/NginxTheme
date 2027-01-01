// The sheet with the files of a game that people come for
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { Tearsheet } from "../../../components/Tearsheet";
import type { SheetSwitch } from "../../../lib/sheet-switch";
import type { Releases } from "../state/releases";
import { PopularFiles } from "./PopularFiles";

/** PopularSheet's props */
export interface PopularSheetProps {
  sheet: SheetSwitch;
  game: string;
  releases?: Releases;
  CD: CDGlobal;
}

/** the files stand under what they are about */
export const PopularSheet: FunctionComponent<PopularSheetProps> = ({
  sheet,
  game,
  releases,
  CD,
}) => (
  <Tearsheet
    label={t("land.popular")}
    size="narrow"
    isOpen={sheet.isOpen.value}
    onClose={sheet.close}
  >
    <PopularFiles inLatest={releases?.inLatest} game={game} CD={CD} />
  </Tearsheet>
);

if (import.meta.env.MODE === "development") {
  PopularSheet.displayName = "PopularSheet";
}
