// A button that copies something and says so in its place. Its styles are in styles/number-views.css.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../api";
import { Icon } from "./Icon";

/** CopyButton's props */
export interface CopyButtonProps {
  /** what is copied; a long text is only put together when somebody wants it */
  text: string | (() => string);
  label: string;
  look?: "btn" | "chip";
  /** there is nothing to copy yet */
  isEmpty?: boolean;
}

/** how long it says that it did */
const SAID_FOR_MS = 1600;

/** as wide with either text */
export const CopyButton: FunctionComponent<CopyButtonProps> = (props) => {
  const { text, label, look = "btn", isEmpty = false } = props;
  const [isCopied, setCopied] = useState(false);
  useEffect(() => {
    const said = isCopied ? window.setTimeout(() => setCopied(false), SAID_FOR_MS) : 0;
    return () => window.clearTimeout(said);
  }, [isCopied]);

  function copy() {
    const copied = typeof text === "string" ? text : text();
    navigator.clipboard?.writeText(copied).then(
      () => setCopied(true),
      () => undefined,
    );
  }

  return (
    <button type="button" class={`${look} copy-button`} disabled={isEmpty} onClick={copy}>
      <Icon name={isCopied ? "check" : "copy"} class="sm" />
      <span class="copy-button__words">
        <span class={isCopied ? "is-away" : ""}>{label}</span>
        <span role="status">{isCopied && t("list.copied")}</span>
      </span>
    </button>
  );
};

if (import.meta.env.MODE === "development") {
  CopyButton.displayName = "CopyButton";
}
