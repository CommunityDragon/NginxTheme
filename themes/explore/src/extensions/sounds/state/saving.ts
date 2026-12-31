// Saving sounds that no link leads to: a place in a zip file, a conversation of two files, or everything that
// the page shows as one zip file. The browser gets them one by one and puts them together itself.
import { signal } from "@preact/signals";
import { type ZipEntry, zipOf } from "../../../lib/zip-file.ts";
import type { PartFile, SoundGroup, Track } from "./player.ts";

/** a file and where it stands in the zip */
interface Wanted {
  path: string;
  file: PartFile;
}

/** as many files are asked for at the same time */
const AT_ONCE = 6;

/** a browser has to keep all of it in memory: music can be more than that */
const MOST_BYTES = 400e6;

/** the memory of a saved file is given back once the browser has it */
const FORGET_AFTER_MS = 60_000;

/** what a moment is called as a folder: "song:disco" is "disco" */
const folderOf = (moment: string) => moment.split(":").at(-1);

/** all files of the page, each once */
function wantedIn(groups: SoundGroup[], folder: string): Wanted[] {
  const files = new Map<string, Wanted>();
  for (const { key, rows } of groups) {
    for (const { language, tracks } of rows.flatMap(({ takes }) => takes)) {
      for (const { file } of tracks.flatMap(({ parts }) => parts)) {
        const path = `${folder}_${language}/${folderOf(key)}/${file?.name}`;
        if (file) {
          files.set(path, { path, file });
        }
      }
    }
  }
  return [...files.values()];
}

/** loads the files side by side; `onFile` hears of each */
async function loadAll(wanted: Wanted[], stopped: AbortSignal, onFile: (done: number) => void) {
  const entries: ZipEntry[] = [];
  const left = wanted.entries();
  const loadNext = async () => {
    // the workers share the list: each takes the next file from it
    for (const [place, { path, file }] of left) {
      entries[place] = { name: path, bytes: await file.load(stopped) };
      onFile(Object.keys(entries).length);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, loadNext));
  return entries;
}

/** gives a file to the browser as a download */
function offer(content: Blob, name: string) {
  const url = URL.createObjectURL(content);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), FORGET_AFTER_MS);
}

/** `tell` shows a sentence by its key when something does not work */
export function createSaving(tell: (key: string) => void, ended: AbortSignal) {
  /** the part of all files that is there, from 0 to 1; undefined while nothing is saved */
  const progress = signal<number | undefined>(undefined);
  let running: AbortController | undefined;

  const stop = () => running?.abort();
  ended.addEventListener("abort", stop, { once: true });

  /** one zip of everything on the page; `folder` is the list's name */
  async function saveAll(groups: SoundGroup[], folder: string) {
    const wanted = wantedIn(groups, folder);
    if (wanted.reduce((sum, { file }) => sum + file.size, 0) > MOST_BYTES) {
      tell("tooMuch");
      return;
    }

    const own = new AbortController();
    running = own;
    progress.value = 0;
    try {
      const entries = await loadAll(wanted, own.signal, (done) => {
        progress.value = own.signal.aborted ? undefined : done / wanted.length;
      });
      offer(zipOf(entries), `${folder}.zip`);
    } catch {
      if (!own.signal.aborted) {
        own.abort(); // the others are of no use
        tell("saveFailed");
      }
    }
    progress.value = undefined;
  }

  /** what plays: its file, or both lines of a conversation */
  async function saveTrack({ parts }: Track) {
    const files = parts.flatMap(({ file }) => file ?? []);
    try {
      const loaded = await Promise.all(files.map((file) => file.load(ended)));
      const entries = files.map(({ name }, index) => ({ name, bytes: loaded[index] }));
      const [{ name, bytes }] = entries;
      if (entries.length === 1) {
        offer(new Blob([bytes]), name);
      } else {
        offer(zipOf(entries), `${name.replace(/\.\w+$/, "")}.zip`);
      }
    } catch {
      tell("saveFailed");
    }
  }

  return { progress, saveAll, saveTrack, stop };
}
