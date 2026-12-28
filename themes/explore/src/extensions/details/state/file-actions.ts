// The buttons other extensions add for a file (contributes.fileActions).
import type { FileAction, PageExt } from "../../../api";

/** a file action's link, its label translated */
export interface FileActionLink {
  href: string;
  icon: string;
  label: string;
}

export type FileActions = ReturnType<typeof fileActions>;

/** other extensions' buttons (contributes.fileActions), the first that matches: forFile() a file's,
 *  extraForFile() the quieter one under it, forFolder() the one a folder shows for the files in it.
 *  The built-in ones come first; setAdded() gives those of the extensions the visitor added */
export function fileActions(ext: Pick<PageExt, "contributions" | "CD">) {
  const withPattern = (action: FileAction) => ({
    ...action,
    pattern: new RegExp(action.match, "i"),
  });
  const builtIn = ext.contributions("fileActions").map(withPattern);
  let actions = builtIn;

  function find(names: string[], candidates: typeof actions): FileActionLink | undefined {
    for (const action of candidates) {
      const match = names.map((name) => action.pattern.exec(name)).find(Boolean);
      if (match) {
        return {
          icon: action.icon,
          label: ext.CD.t(action.label, action.en),
          href: action.href.replace(/\{(name|\d+)\}/g, (_, group) =>
            encodeURIComponent(group === "name" ? match.input : match[+group] || ""),
          ),
        };
      }
    }
  }

  return {
    setAdded(added: FileAction[]) {
      actions = [...builtIn, ...added.map(withPattern)];
    },
    forFile: (name: string) =>
      find(
        [name],
        actions.filter(({ isExtra }) => !isExtra),
      ),
    extraForFile: (name: string) =>
      find(
        [name],
        actions.filter(({ isExtra }) => isExtra),
      ),
    forFolder: (names: string[]) =>
      find(
        names,
        actions.filter(({ folder }) => folder),
      ),
  };
}
