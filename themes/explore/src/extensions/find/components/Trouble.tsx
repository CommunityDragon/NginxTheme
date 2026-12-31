// Why there is nothing to show, and what helps.
import type { FunctionComponent } from "preact";
import type { FindProps } from "./FindView";

/** nothing fits, or no answer: those have a button */
export const Trouble: FunctionComponent<FindProps> = ({ t, finder }) => {
  const status = finder.status.value;
  const isAnswered = status === "done" || status === "idle";
  const isElsewhere = isAnswered && finder.game.value !== "";
  return (
    <div class="empty numbers-notice" role="status">
      <p>{t(isAnswered ? "none" : status)}</p>
      {isElsewhere && (
        <button type="button" class="btn" onClick={() => finder.pickGame("")}>
          {t("everywhere")}
        </button>
      )}
      {(status === "busy" || status === "away") && (
        <button type="button" class="btn" onClick={finder.again}>
          {t("again")}
        </button>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Trouble.displayName = "Trouble";
}
