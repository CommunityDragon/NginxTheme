// What the game itself knows a thing by, which the Riot API and matches have in place of its name, with a button
// that copies it. Its styles are in styles/list-views.css.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../api";
import { Icon } from "./Icon";

/** ThingId's props */
export interface ThingIdProps {
  /** older files have none */
  id?: string;
  /** what the button says: "Copy the id" */
  copy: string;
}

/** how long the button says that it is copied */
const SAID_FOR_MS = 1600;

/** the button is there at once, and says in its place that it is copied */
export const ThingId: FunctionComponent<ThingIdProps> = ({ id, copy }) => {
  const [isCopied, setCopied] = useState(false);
  useEffect(() => {
    const said = isCopied ? window.setTimeout(() => setCopied(false), SAID_FOR_MS) : 0;
    return () => window.clearTimeout(said);
  }, [isCopied]);

  if (!id) {
    return null;
  }
  return (
    <p class="thing-id">
      <code>{id}</code>
      <button
        type="button"
        class="thing-id__copy"
        title={copy}
        aria-label={copy}
        onClick={() => navigator.clipboard?.writeText(id).then(() => setCopied(true))}
      >
        <Icon name={isCopied ? "check" : "copy"} class="sm" />
      </button>
      <span class="thing-id__said" role="status">
        {isCopied && t("list.copied")}
      </span>
    </p>
  );
};

if (import.meta.env.MODE === "development") {
  ThingId.displayName = "ThingId";
}
