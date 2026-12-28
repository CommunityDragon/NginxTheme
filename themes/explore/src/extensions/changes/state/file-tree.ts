// The list of changed files as folders to walk through.
import type { FileCounts } from "./files";

/** what happened to a file */
export type Fate = keyof FileCounts;

export interface ChangedFile {
  path: string;
  fate: Fate;
  /** where a moved file was */
  from?: string;
}

const FATES: Record<string, Fate> = { "+": "added", "~": "changed", ">": "moved", "-": "removed" };

/** a line is "+ path", "~ path", "- path" or "> old<tab>new" */
export function readFiles(list: string): ChangedFile[] {
  return list
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => {
      const fate = FATES[line[0]];
      const [path, movedTo] = line.slice(2).split("\t");
      return movedTo ? { path: movedTo, fate, from: path } : { path, fate };
    });
}

/** a folder with changed files somewhere in it */
export interface Folder {
  /** its name; several when each has only the next in it: "assets/characters" */
  name: string;
  path: string;
  counts: FileCounts;
}

export const noFiles = (): FileCounts => ({ added: 0, changed: 0, moved: 0, removed: 0 });

/** what is directly in a folder ("" is the top): folders with their counts, and files */
export function openFolder(files: ChangedFile[], folder: string) {
  const start = folder === "" ? "" : `${folder}/`;
  const folders = new Map<string, { counts: FileCounts; files: ChangedFile[] }>();
  const direct: ChangedFile[] = [];

  for (const file of files) {
    if (!file.path.startsWith(start)) {
      continue;
    }
    const slash = file.path.indexOf("/", start.length);
    if (slash < 0) {
      direct.push(file);
      continue;
    }
    const name = file.path.slice(start.length, slash);
    const found = folders.get(name) ?? { counts: noFiles(), files: [] };
    found.counts[file.fate] += 1;
    found.files.push(file);
    folders.set(name, found);
  }

  return {
    files: direct,
    folders: [...folders].map(
      ([name, found]): Folder => ({
        ...onlyWay(start + name, name, found.files),
        counts: found.counts,
      }),
    ),
  };
}

/** goes on into a folder that has nothing but one other folder */
function onlyWay(path: string, name: string, files: ChangedFile[]): { path: string; name: string } {
  const start = `${path}/`;
  const next = files[0].path.slice(start.length).split("/");
  const isOnly =
    next.length > 1 && files.every((file) => file.path.startsWith(`${start}${next[0]}/`));
  return isOnly ? onlyWay(start + next[0], `${name}/${next[0]}`, files) : { path, name };
}
