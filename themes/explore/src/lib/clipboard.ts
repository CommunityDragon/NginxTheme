// Copying to the clipboard for the extensions: a toast confirms each copy.
import type { PageExt } from "../api";

type CopyExt = Pick<PageExt, "CD" | "toast" | "signal">;

/** copies the text and says so in a toast */
export const copyText = (ext: CopyExt, text: string) =>
  navigator.clipboard?.writeText(text).then(() => ext.toast(ext.CD.t("list.copied", "Copied")));

/** makes the [data-copy] buttons inside root copy their data-copy text */
export const connectCopyButtons = (ext: CopyExt, root: Element) =>
  root.addEventListener(
    "click",
    (e) => {
      const button = (e.target as Element).closest<HTMLElement>("[data-copy]");
      if (button) {
        copyText(ext, button.dataset.copy || "");
      }
    },
    { signal: ext.signal },
  );
