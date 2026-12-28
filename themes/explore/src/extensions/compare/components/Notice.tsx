// What the page says when there are no differences to show.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Comparison } from "../../../workers/compare/protocol";
import type { Compare } from "../state/compare";
import { mediaOf } from "../state/kinds";

/** Notice's props */
export interface NoticeProps {
  t: Translate;
  compare: Compare;
}

/** loading, failed, the same, new, gone, or a kind of file nobody can read; nothing else */
export const Notice: FunctionComponent<NoticeProps> = ({ t, compare }) => {
  const { status, comparison, file, before, after } = compare;
  if (status.value === "waiting") {
    return (
      <div class="compare-card compare-card--waiting" role="status">
        {t("loading")}
      </div>
    );
  }
  if (status.value === "failed") {
    return (
      <div class="compare-card" role="alert">
        <p>{t("failed")}</p>
        <button type="button" class="btn" onClick={compare.again}>
          {t("again")}
        </button>
      </div>
    );
  }

  const key = comparison.value
    ? sentenceFor(comparison.value, mediaOf(file.value) !== undefined)
    : (file.value && "noOther") || "noFile";
  return key ? (
    <div class="compare-card" role="status">
      <p>{t(key, { before: before.value, after: after.value })}</p>
    </div>
  ) : null;
};

if (import.meta.env.MODE === "development") {
  Notice.displayName = "Notice";
}

/** the string to show, "" when the differences speak for themselves */
function sentenceFor({ sizes, isSame, groups, hunks, total }: Comparison, isMedia: boolean) {
  if (sizes.before === undefined) {
    return sizes.after === undefined ? "inNeither" : "isNew";
  }
  if (sizes.after === undefined) {
    return "isGone";
  }
  if (isSame) {
    return "isSame";
  }
  if (groups || hunks) {
    return total === 0 ? "onlyOrder" : "";
  }
  return isMedia ? "" : "notReadable";
}
