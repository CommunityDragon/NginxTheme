// The updater's last check: its sentence at once (so it wraps as it will), the time in it a bar
// until the digest is in, then that time fading in (.in)
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import { when } from "../../state/util";
import { PlaceholderBar } from "../placeholder-bar";

export interface Props {
  /** when it checked; missing before a first digest */
  checkedAt?: number;
  CD: CDGlobal;
}

export const LastCheck: FunctionComponent<Props> = ({ checkedAt: c, CD }) => {
  const s = t("land.checkedAgo");
  const [pre, post] = s.split("{ago}");
  if (post === undefined) return <p class="last-check">{c ? s : <PlaceholderBar />}</p>;
  return (
    <p class="last-check">
      {pre}
      {c ? <span class="in">{when(c, CD.lang)}</span> : <PlaceholderBar />}
      {post}
    </p>
  );
};

if (import.meta.env.MODE === "development") LastCheck.displayName = "LastCheck";
