// A button that copies something and says so in its place. Its styles are in styles/list-views.css.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../api";
import { Icon } from "./Icon";

/** CopyButton's props */
export interface CopyButtonProps {
  /** what is copied */
  text: string;
  label: string;
}

/** how long it says that it did */
const SAID_FOR_MS = 1600;

/** as wide with either text */
export const CopyButton: FunctionComponent<CopyButtonProps> = ({ text, label }) => {
  const [isCopied, setCopied] = useState(false);
  useEffect(() => {
    const said = isCopied ? window.setTimeout(() => setCopied(false), SAID_FOR_MS) : 0;
    return () => window.clearTimeout(said);
  }, [isCopied]);

  return (
    <button
      type="button"
      class="btn copy-button"
      onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}
    >
      <Icon name={isCopied ? "check" : "copy"} class="sm" />
      <span class={isCopied ? "is-away" : ""}>{label}</span>
      <span class="copy-button__said" role="status">
        {isCopied && t("list.copied")}
      </span>
    </button>
  );
};

if (import.meta.env.MODE === "development") {
  CopyButton.displayName = "CopyButton";
}
