// Under the board: how many units the team has, and once it has one, links to copy the team's
// address and to clear it.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { t } from "../../../api";
import { addressToShare } from "../../../lib/page-address";

/** TeamCount's props */
export interface TeamCountProps {
  /** the team's size */
  count: number;
  /** empties the team */
  onClear: () => void;
}

/** the team's size, with copy-address and clear links */
export const TeamCount: FunctionComponent<TeamCountProps> = ({ count, onClear }) => {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard?.writeText(addressToShare()).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {},
    );
  return (
    <div class="team-count num">
      <span>{t("tftplan.count", { n: count })}</span>
      {count > 0 && (
        <span class="team-count__actions">
          <button type="button" class="text-link" onClick={copy}>
            {t(copied ? "list.copied" : "list.copy")}
          </button>
          <button type="button" class="text-link" onClick={onClear}>
            {t("tftplan.clear")}
          </button>
        </span>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  TeamCount.displayName = "TeamCount";
}
