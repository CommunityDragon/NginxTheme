// The hook behind the mark on a row whose link was just copied.
import { useRef, useState } from "preact/hooks";

/** how long a row shows its link was copied */
const COPIED_MARK_MS = 1600;

/** The url of the row whose link was just copied ("" for none), marked for a moment. */
export function useCopyFeedback() {
  const [copied, setCopied] = useState("");
  const copyTimer = useRef(0);
  return {
    copied,
    /** marks url's row as copied, for a moment */
    mark(url: string) {
      setCopied(url);
      clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(""), COPIED_MARK_MS);
    },
    /** drops the pending unmark (the worker link closed: another patch, or the palette closing) */
    stop() {
      clearTimeout(copyTimer.current);
    },
  };
}
