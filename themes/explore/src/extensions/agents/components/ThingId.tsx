// The id that the game itself knows a thing by, which the Riot API and matches have in place of its name.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t as siteText } from "../../../api";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";

/** ThingId's props */
export interface ThingIdProps {
  t: Translate;
  /** older files have none */
  uuid?: string;
}

/** how long the button says that it is copied */
const SAID_FOR_MS = 1600;

/** the button is there at once, and says in its place that it is copied */
export const ThingId: FunctionComponent<ThingIdProps> = ({ t, uuid }) => {
  const [isCopied, setCopied] = useState(false);
  useEffect(() => {
    const said = isCopied ? window.setTimeout(() => setCopied(false), SAID_FOR_MS) : 0;
    return () => window.clearTimeout(said);
  }, [isCopied]);

  if (!uuid) {
    return null;
  }
  return (
    <p class="thing-id">
      <code>{uuid}</code>
      <button
        type="button"
        class="thing-id__copy"
        title={t("copyId")}
        aria-label={t("copyId")}
        onClick={() => navigator.clipboard?.writeText(uuid).then(() => setCopied(true))}
      >
        <Icon name={isCopied ? "check" : "copy"} class="sm" />
      </button>
      <span class="thing-id__said" role="status">
        {isCopied && siteText("list.copied")}
      </span>
    </p>
  );
};

if (import.meta.env.MODE === "development") {
  ThingId.displayName = "ThingId";
}
