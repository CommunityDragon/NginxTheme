// Copying to the clipboard for the extensions: a toast confirms each copy.
import type { Ctx } from "../core/ext/api";

/** copies the text and says so in a toast */
export const copyText = (ctx: Ctx, text: string) =>
  navigator.clipboard?.writeText(text).then(() => ctx.toast(ctx.CD.t("list.copied", "Copied")));

/** makes the [data-copy] buttons inside root copy their data-copy text */
export const connectCopyButtons = (ctx: Ctx, root: Element) =>
  root.addEventListener(
    "click",
    (e) => {
      const button = (e.target as Element).closest<HTMLElement>("[data-copy]");
      if (button) {
        copyText(ctx, button.dataset.copy || "");
      }
    },
    { signal: ctx.signal },
  );
