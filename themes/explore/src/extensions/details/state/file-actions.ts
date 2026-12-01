// The buttons other extensions add for a file (contributes.fileActions).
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
    .map((action) => ({ ...action, pattern: new RegExp(action.match, "i") }));
  return (name: string): FileActionLink | undefined => {
    for (const action of actions) {
      const match = action.pattern.exec(name);
      if (match) {
        return {
          icon: action.icon,
          label: ctx.t(action.label, action.en),
          href: action.href.replace(/\{(name|\d+)\}/g, (_, group) =>
            encodeURIComponent(group === "name" ? name : match[+group] || ""),
          ),
        };
      }
    }
  };
}
