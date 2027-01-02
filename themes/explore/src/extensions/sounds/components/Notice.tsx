// Why there are no sounds to show, and what helps.

import type { FunctionComponent } from "preact";
import { CardsNotice } from "../../../components/CardsNotice";
import type { Translate } from "../../../lib/dict";
import { pageAddress } from "../../../lib/page-address";
import type { Sounds, Status } from "../state/sounds";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  sounds: Sounds;
  /** of the patch, or of what shows */
  status: Status;
}

/** nothing of this kind, nothing in this patch, or no answer */
export const Notice: FunctionComponent<NoticeProps> = ({ t, sounds, status }) => (
  <CardsNotice>
    <p>{t(textOf(sounds, status))}</p>
    {status === "noPatch" && (
      <a class="btn" href={`/lol/${pageAddress.now().search}`}>
        {t("onLatest")}
      </a>
    )}
    {(status === "failed" || status === "crowded") && (
      <button type="button" class="btn" onClick={sounds.again}>
        {t("again")}
      </button>
    )}
  </CardsNotice>
);

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}

/** the key of the text that fits */
function textOf({ kind, counts }: Sounds, status: Status) {
  if (status !== "done") {
    return status;
  }
  if (counts.value[kind.value] > 0) {
    return "noMatch";
  }
  return kind.value === "voice" ? "noVoice" : "noEffects";
}
