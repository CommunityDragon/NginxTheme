// The changed files of a patch as signals: the list, once somebody wants to see it, what is picked of
// it and the folder that is open.
import { computed, signal } from "@preact/signals";
import type { Changes } from "./changes";
import { type ChangedFile, type Fate, openFolder, readFiles } from "./file-tree";
import { changedFiles } from "./files";

export type FileList = ReturnType<typeof createFileList>;

/** the files of a patch or a build; `folder` is its changesFolder */
export function createFileList(changes: Changes, folder: string, ended: AbortSignal) {
  const files = signal<ChangedFile[] | undefined>(undefined);
  const hasFailed = signal(false);
  const fate = signal<Fate | undefined>(undefined);
  const word = signal("");
  let isAsked = false;

  /** the files with the picked fate */
  const picked = computed(() => {
    const all = files.value ?? [];
    return fate.value ? all.filter((file) => file.fate === fate.value) : all;
  });
  /** the open folder, or every file with the word in its path */
  const shown = computed(() => {
    const needle = word.value.trim().toLowerCase();
    return needle
      ? { folders: [], files: picked.value.filter(({ path }) => path.includes(needle)) }
      : openFolder(picked.value, changes.picks.value.files);
  });

  async function load() {
    if (isAsked) {
      return;
    }
    isAsked = true;
    hasFailed.value = false;
    try {
      files.value = readFiles(await changedFiles(folder, ended));
    } catch {
      isAsked = false;
      hasFailed.value = !ended.aborted;
    }
  }

  return { files, hasFailed, fate, word, shown, load };
}
