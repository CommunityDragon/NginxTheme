// How far the files are, or why there is nothing on the stage.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../lib/dict";
import type { EmbedStatus } from "../../lib/embed-view";

/** EmbedNotice's props */
export interface EmbedNoticeProps {
  t: Translate;
  status: EmbedStatus;
  retry(): void;
}

/** a load that is over in a moment shows nothing (embed.css) */
export const EmbedNotice: FunctionComponent<EmbedNoticeProps> = ({ t, status, retry }) => {
  const { kind, text, progress = 0, canRetry } = status;
  if (kind === "loading" || kind === "ready") {
    return (
      <progress
        class={`embed-progress${kind === "loading" ? " is-shown" : ""}`}
        max={1}
        value={kind === "ready" ? 1 : progress}
        aria-label={text}
        aria-hidden={kind === "ready"}
      />
    );
  }
  return (
    <div class="embed-trouble" role="alert">
      <p>{kind === "noWebgl" ? t("noWebgl") : text}</p>
      {canRetry && (
        <button type="button" class="embed-trouble__retry" onClick={retry}>
          {t("retry")}
        </button>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  EmbedNotice.displayName = "EmbedNotice";
}
