// Before anything is asked: the place for a picture, and what to try.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { ChoosePicture } from "./ChoosePicture";
import { Examples } from "./Examples";
import type { FindProps } from "./FindView";

/** StartPage's props */
export interface StartPageProps extends FindProps {
  /** why the picture that was here is not */
  note?: string;
}

const isApple = /Mac|iP/.test(navigator.platform);

/** the whole of the large place is a button */
export const StartPage: FunctionComponent<StartPageProps> = ({ t, finder, note }) => (
  <>
    <ChoosePicture class="find-drop" onPicture={finder.give}>
      <Icon name="scan" />
      <b class="find-drop__mouse">{t("drop")}</b>
      <span class="find-drop__mouse">{t("dropMore", { key: isApple ? "⌘V" : t("pasteKey") })}</span>
      <b class="find-drop__finger">{t("choose")}</b>
      <span class="find-drop__finger">{t("chooseMore")}</span>
    </ChoosePicture>
    {note && (
      <p class="find-note" role="alert">
        {note}
      </p>
    )}
    <p class="hint">{t("private")}</p>
    <Examples t={t} finder={finder} />
  </>
);

if (import.meta.env.MODE === "development") {
  StartPage.displayName = "StartPage";
}
