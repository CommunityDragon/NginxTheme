// The buttons other extensions add for a file (contributes.fileActions).

import type { FileAction, PageExt } from "../../../api";
import { inQuery } from "../../../lib/find-url.ts";
import { viewLink } from "../../../lib/view-root.ts";

/** a file action's link, its label translated */
export interface FileActionLink {
  href: string;
  icon: string;
  label: string;
}

export type FileActions = ReturnType<typeof fileActions>;

/** other extensions' buttons (contributes.fileActions), the first that matches: forFile() a file's,
 *  forFolder() the one a folder shows for the files in it. extrasForFile(): the quieter ones under it.
 *  The built-in ones come first; setAdded() gives those of the extensions the visitor added */
export function fileActions(ext: Pick<PageExt, "contributions" | "CD" | "route">) {
  const withPattern = (action: FileAction) => ({
    ...action,
    pattern: new RegExp(action.match, "i"),
  });
  const builtIn = ext.contributions("fileActions").map(withPattern);
  let actions = builtIn;

  const { patch, prefix } = ext.route;
  const folders: Record<string, string> = { patch, folder: `${patch}/${prefix}` };

  /** the links of those that match one of the names */
  const linksFor = (names: string[], candidates: typeof actions) =>
    candidates
      .filter(({ href }) => patch !== "" || !href.includes("{patch}"))
      .flatMap((action): FileActionLink[] => {
        const match = names.map((name) => action.pattern.exec(name)).find(Boolean);
        if (!match) {
          return [];
        }
        const valueFor = (group: string) =>
          group === "name" ? match.input : (folders[group] ?? match[+group] ?? "");
        const href = action.href.replace(/\{(name|patch|folder|\d+)\}/g, (_, group) =>
          inQuery(valueFor(group)),
        );
        return [
          {
            icon: action.icon,
            label: ext.CD.t(action.label, action.en),
            href: viewLink(href, `/${folders.folder}`),
          },
        ];
      });

  return {
    setAdded(added: FileAction[]) {
      actions = [...builtIn, ...added.map(withPattern)];
    },
    forFile: (name: string) =>
      linksFor(
        [name],
        actions.filter(({ isExtra }) => !isExtra),
      ).at(0),
    extrasForFile: (name: string) =>
      linksFor(
        [name],
        actions.filter(({ isExtra }) => isExtra),
      ),
    forFolder: (names: string[]) =>
      linksFor(
        names,
        actions.filter(({ folder }) => folder),
      ).at(0),
  };
}
