import type { Ctx } from "../../../core/ext/api";

/** a file action's link, its label translated */
export interface FileActionLink {
  href: string;
  icon: string;
  label: string;
}

/** other extensions' buttons for a file (contributes.fileActions): the first that matches is
 *  primary */
export function fileActions(ctx: Ctx) {
  const actions = ctx
    .contributions("fileActions")
    .map((a) => ({ ...a, re: new RegExp(a.match, "i") }));
  return (name: string): FileActionLink | undefined => {
    for (const a of actions) {
      const m = a.re.exec(name);
      if (m)
        return {
          icon: a.icon,
          label: ctx.t(a.label, a.en),
          href: a.href.replace(/\{(name|\d+)\}/g, (_, k) =>
            encodeURIComponent(k === "name" ? name : m[+k] || ""),
          ),
        };
    }
  };
}
