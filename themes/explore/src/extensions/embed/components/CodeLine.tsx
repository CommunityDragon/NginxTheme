// The finished line of HTML, and the button that copies it.
import type { FunctionComponent } from "preact";
import { useRef, useState } from "preact/hooks";
import { t as siteText } from "../../../api";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import type { FrameState } from "../state/frame";

/** CodeLine's props */
export interface CodeLineProps {
  t: Translate;
  frame: FrameState;
}

/** the button says for so long that it has done it */
const SAYS_SO = 2000;

/** a press on the line selects all of it, for a browser that lets no page copy */
export const CodeLine: FunctionComponent<CodeLineProps> = ({ t, frame }) => {
  const field = useRef<HTMLTextAreaElement>(null);
  const [isCopied, setCopied] = useState(false);
  const timer = useRef(0);

  async function copy() {
    field.current?.select();
    await navigator.clipboard?.writeText(frame.line.peek());
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), SAYS_SO);
  }

  return (
    <div class="embed-sheet__line">
      <textarea
        ref={field}
        class="embed-sheet__code"
        readOnly
        rows={5}
        spellcheck={false}
        aria-label="HTML"
        value={frame.line.value}
        onFocus={(e) => e.currentTarget.select()}
      />
      <button type="button" class="btn primary embed-sheet__copy" onClick={() => copy()}>
        <Icon name="copy" class="sm" />
        <span aria-live="polite">{isCopied ? siteText("list.copied") : t("copy")}</span>
      </button>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  CodeLine.displayName = "CodeLine";
}
