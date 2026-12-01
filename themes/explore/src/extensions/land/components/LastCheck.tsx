// The updater's last check: its sentence at once (so it wraps as it will), the time in it a bar
// until the digest is in, then that time fading in (.fades-in)
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import { when } from "../state/format";
import { PlaceholderBar } from "./PlaceholderBar";

/** LastCheck's props */
export interface LastCheckProps {
  /** when it checked; missing before a first digest */
  checkedAt?: number;
  CD: CDGlobal;
}

/** the updater's last check, its time fading in */
export const LastCheck: FunctionComponent<LastCheckProps> = ({ checkedAt, CD }) => {
  const sentence = t("land.checkedAgo");
  const [before, after] = sentence.split("{ago}");
  if (after === undefined) {
    return <p class="last-check">{checkedAt ? sentence : <PlaceholderBar />}</p>;
  }
  return (
    <p class="last-check">
      {before}
      {checkedAt ? <span class="fades-in">{when(checkedAt, CD.lang)}</span> : <PlaceholderBar />}
      {after}
    </p>
  );
};

if (import.meta.env.MODE === "development") {
  LastCheck.displayName = "LastCheck";
}
