import type { Ctx } from "../core/ext/api";

/** copy s and say so */
export const copy = (ctx: Ctx, s: string) =>
  navigator.clipboard?.writeText(s).then(() => ctx.toast(ctx.CD.t("list.copied", "Copied")));

/** wire [data-copy] buttons inside root */
export const copies = (ctx: Ctx, root: Element) =>
  root.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLElement>("[data-copy]");
    if (b) copy(ctx, b.dataset.copy || "");
  });
