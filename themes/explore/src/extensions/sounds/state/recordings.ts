// How a recording of a list is played and saved. Most are files of their own; the others are a place in a zip
// file, of which only those bytes are asked for.
import { fetchWatched } from "../../../lib/fetch-watched.ts";
import { fileUrl } from "../../../lib/version-pictures.ts";
import type { Line, Recording } from "./files.ts";
import type { Part } from "./player.ts";

/** what the server answers when it sends a part of a file */
const PARTIAL = 206;

/** what a zip file is made of, without a size: about what a second takes, and what a line takes */
const BYTES_PER_SECOND = 14_000;
const BYTES_PER_LINE = 35_000;

/** the file that a recording is, or is in */
const fileWith = (line: Line, { file }: Recording) => file ?? line.file ?? "";

/** how it is called: with the number of a place, which has no file of its own */
export const addressIn = (line: Line, recording: Recording) =>
  `${fileWith(line, recording)}#${recording.start ?? ""}`;

/** ".ogg" */
const endingOf = (line: Line, recording: Recording) =>
  `.${recording.type ?? fileWith(line, recording).split(".").at(-1)}`;

/** about how many bytes it has */
const sizeOf = ({ size, seconds }: Recording) =>
  size ?? (seconds ? seconds * BYTES_PER_SECOND : BYTES_PER_LINE);

/** those of a version, until the page has `ended` */
export function createRecordings(version: string, ended: AbortSignal) {
  /** the addresses of the places that were played */
  const places = new Map<string, Promise<string>>();

  /** its bytes, as a file of its own has them */
  async function load(line: Line, recording: Recording, signal = ended) {
    const { start, size = 0 } = recording;
    const url = fileUrl(version, fileWith(line, recording));
    const isPlace = start !== undefined;
    const headers = isPlace ? { Range: `bytes=${start}-${start + size - 1}` } : undefined;
    const response = await fetchWatched(url, { headers, signal });
    if (!response.ok) {
      throw new Error(`${response.status} ${url}`);
    }
    const bytes = await response.arrayBuffer();
    const isWhole = isPlace && response.status !== PARTIAL;
    return new Uint8Array(isWhole ? bytes.slice(start, start + size) : bytes);
  }

  async function placeUrl(line: Line, recording: Recording) {
    const bytes = await load(line, recording);
    const type = recording.type === "wav" ? "audio/wav" : "audio/ogg";
    return URL.createObjectURL(new Blob([bytes], { type }));
  }

  /** the address of a place: its bytes as a file that only this page has */
  function askPlace(line: Line, recording: Recording) {
    const key = addressIn(line, recording);
    const asked = places.get(key) ?? placeUrl(line, recording);
    places.set(key, asked);
    asked.catch(() => places.delete(key));
    return asked;
  }

  /** `name` is what it is called when it is saved, without its ending */
  function partOf(line: Line, recording: Recording, name = line.id): Part {
    const isPlace = recording.start !== undefined;
    const url = fileUrl(version, fileWith(line, recording));
    return {
      url: isPlace ? () => askPlace(line, recording) : url,
      seconds: recording.seconds,
      file: {
        name: name + endingOf(line, recording),
        size: sizeOf(recording),
        load: (signal) => load(line, recording, signal),
      },
    };
  }

  /** gives the memory back: their list is gone */
  function forget() {
    for (const asked of places.values()) {
      asked.then(URL.revokeObjectURL, () => undefined);
    }
    places.clear();
  }
  ended.addEventListener("abort", forget, { once: true });

  return { partOf, load, forget };
}
