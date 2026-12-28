// Why there are no sounds to show, and what helps.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { addressOf } from "../state/address";
import type { Sounds } from "../state/sounds";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  sounds: Sounds;
}

/** nothing of this kind, nothing in this patch, or no answer */
export const Notice: FunctionComponent<NoticeProps> = ({ t, sounds }) => {
  const status = sounds.status.value;
  return (
    <div class="empty sounds-notice" role="status">
      <p>{t(textOf(sounds))}</p>
      {status === "noPatch" && (
        <a class="btn" href={`/lol/latest/${addressOf(sounds.picks.value)}`}>
          {t("onLatest")}
        </a>
      )}
      {(status === "failed" || status === "crowded") && (
        <button type="button" class="btn" onClick={sounds.again}>
          {t("again")}
        </button>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}

/** the key of the text that fits */
function textOf({ status, picks, counts }: Sounds) {
  if (status.value === "waiting") {
    return "loading";
  }
  if (status.value !== "done") {
    return status.value;
  }
  const { kind } = picks.value;
  if (counts.value[kind] > 0) {
    return "noMatch";
  }
  return kind === "voice" ? "noVoice" : "noEffects";
}
