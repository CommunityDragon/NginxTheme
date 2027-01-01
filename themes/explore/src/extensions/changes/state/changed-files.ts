// The changed files of a patch as signals: the list, once somebody wants to see it, what is picked of
// it and the folder that is open.
import { computed, type ReadonlySignal, signal } from "@preact/signals";
import { type ChangedFile, type Fate, openFolder, readFiles } from "./file-tree";
import { changedFiles } from "./files";

export type FileList = ReturnType<typeof createFileList>;

/** what the page around the files knows */
export interface FileListOptions {
  /** the patch's changesFolder (./files) */
  folder: string;
  /** the folder that is open */
  open: ReadonlySignal<string>;
  /** what is typed */
  word: ReadonlySignal<string>;
}

/** the files of a patch or a build */
export function createFileList({ folder, open, word }: FileListOptions, ended: AbortSignal) {
  const files = signal<ChangedFile[] | undefined>(undefined);
  const hasFailed = signal(false);
  const fate = signal<Fate | undefined>(undefined);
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
      : openFolder(picked.value, open.value);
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

  /** only those that it happened to, without one all */
  function pickFate(picked?: Fate) {
    fate.value = picked;
  }

  return { files, hasFailed, fate, pickFate, shown, load };
}
