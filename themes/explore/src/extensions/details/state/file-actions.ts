// The buttons other extensions add for a file (contributes.fileActions).
import type { PageExt } from "../../../api";

/** a file action's link, its label translated */
export interface FileActionLink {
  href: string;
  icon: string;
  label: string;
}

/** other extensions' buttons for a file (contributes.fileActions): the first that matches is
 *  primary */
export function fileActions(ext: Pick<PageExt, "contributions" | "CD">) {
  const actions = ext
    .contributions("fileActions")
    .map((action) => ({ ...action, pattern: new RegExp(action.match, "i") }));
  return (name: string): FileActionLink | undefined => {
    for (const action of actions) {
      const match = action.pattern.exec(name);
      if (match) {
        return {
          icon: action.icon,
          label: ext.CD.t(action.label, action.en),
          href: action.href.replace(/\{(name|\d+)\}/g, (_, group) =>
            encodeURIComponent(group === "name" ? name : match[+group] || ""),
          ),
        };
      }
    }
  };
}
