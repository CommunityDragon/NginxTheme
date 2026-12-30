// The button that copies a text. It says so itself, where one pressed.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";

/** CopyLink's props */
export interface CopyLinkProps {
  t: Translate;
  /** what it copies */
  text: string;
  /** "btn primary" */
  class: string;
  /** read out in place of the words on it */
  label?: string;
  /** it is the next thing to press: the page was opened with the keyboard */
  isNext?: boolean;
  /** the words on it */
  children: ComponentChildren;
}

/** how long it says that the text is copied */
const SAID_MS = 1600;

/** as wide with one text as with the other */
export const CopyLink: FunctionComponent<CopyLinkProps> = (props) => {
  const { t, text, class: look, label, isNext = false, children } = props;
  const [isCopied, setIsCopied] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isNext) {
      button.current?.focus({ preventScroll: true });
    }
  }, [isNext]);

  useEffect(() => {
    if (!isCopied) {
      return;
    }
    const said = window.setTimeout(() => setIsCopied(false), SAID_MS);
    return () => window.clearTimeout(said);
  }, [isCopied]);
  // another link is not copied yet
  useEffect(() => setIsCopied(false), [text]);

  return (
    <button
      ref={button}
      type="button"
      class={isCopied ? `${look} copy-link is-copied` : `${look} copy-link`}
      aria-label={isCopied ? t("copied") : label}
      onClick={() =>
        navigator.clipboard?.writeText(text).then(
          () => setIsCopied(true),
          () => undefined,
        )
      }
    >
      <span class="copy-link__words" aria-hidden={isCopied}>
        <Icon name="copy" class="sm" />
        {children}
      </span>
      <span class="copy-link__done" role="status">
        {isCopied && (
          <>
            <svg class="i sm" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            {t("copied")}
          </>
        )}
      </span>
    </button>
  );
};

if (import.meta.env.MODE === "development") {
  CopyLink.displayName = "CopyLink";
}
