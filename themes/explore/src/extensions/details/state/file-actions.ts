// The buttons other extensions add for a file (contributes.fileActions), and which of them has a preview here.

import type { FileAction, PageExt } from "../../../api";
import { inQuery } from "../../../lib/find-url.ts";
import { viewLink } from "../../../lib/view-root.ts";

/** a file action's link, its label translated */
export interface FileActionLink {
  href: string;
  icon: string;
  label: string;
  /** whose it is */
  ext: string;
  /** how high what it leads to is in small, for one that has that */
  preview?: number;
}

export type FileActions = ReturnType<typeof fileActions>;

type Candidate = Omit<FileAction, "folder" | "isExtra"> & { ext: string; pattern: RegExp };

/** other extensions' buttons (contributes.fileActions), the first that matches: forFile() a file's,
 *  forFolder() the one a folder shows for the files in it. extrasForFile(): the quieter ones under it.
 *  The built-in ones come first; setAdded() gives those of the extensions the visitor added. What a folder is itself,
 *  such as a character, comes before the files in it; previewFor() says which of them has a preview */
export function fileActions(ext: Pick<PageExt, "contributions" | "CD" | "route">) {
  const withPattern = <Action extends { match: string }>(action: Action) => ({
    ...action,
    pattern: new RegExp(action.match, "i"),
  });
  const builtIn: (FileAction & { ext: string; pattern: RegExp })[] = ext
    .contributions("fileActions")
    .map(withPattern);
  let actions = builtIn;

  const { patch, prefix } = ext.route;
  const folders: Record<string, string> = { patch, folder: `${patch}/${prefix}` };

  /** the links of those that match one of the names */
  const linksFor = (names: string[], candidates: Candidate[]) =>
    candidates
      .filter(({ href }) => patch !== "" || !/\{(?:patch|folder)\}/.test(href))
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
            ext: action.ext,
            preview: action.preview,
          },
        ];
      });

  const [ofFolder] = linksFor(
    [folders.folder],
    ext.contributions("folderActions").map(withPattern),
  );

  const forFile = (name: string) =>
    linksFor(
      [name],
      actions.filter(({ isExtra }) => !isExtra),
    ).at(0);
  const extrasForFile = (name: string) =>
    linksFor(
      [name],
      actions.filter(({ isExtra }) => isExtra),
    );
  const forFolder = (names: string[]) =>
    ofFolder ??
    linksFor(
      names,
      actions.filter(({ folder }) => folder),
    ).at(0);

  return {
    setAdded(added: FileAction[]) {
      actions = [...builtIn, ...added.map((action) => withPattern({ ...action, ext: "store" }))];
    },
    forFile,
    extrasForFile,
    forFolder,
    /** of the file, or of the folder with these files */
    previewFor: (name: string | undefined, names: string[]) =>
      (name === undefined ? [forFolder(names)] : [forFile(name), ...extrasForFile(name)]).find(
        (link) => link?.preview !== undefined,
      ),
  };
}
