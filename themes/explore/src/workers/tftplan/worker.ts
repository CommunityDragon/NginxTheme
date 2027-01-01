// TFT planner worker: downloads cdragon/tft/<locale>.json (tens of MB) and the finished files of the
// same version, parses them off the main thread and posts back only what the planner draws (trim.ts).
import { fetchWatched } from "../../lib/fetch-watched.ts";
import type { WorkerReply, WorkerRequest } from "./protocol.ts";
import { type Finished, type RawTftJson, trimForPlanner } from "./trim.ts";

/** the things of a finished file; none where the version has no such file, null when it could not be
 *  read */
async function readFinished<K extends keyof Finished>(
  folder: string,
  kind: K,
): Promise<Finished[K] | null> {
  try {
    const response = await fetchWatched(`${folder}${kind}/en_us.json`);
    if (response.status === 404) {
      return [] as unknown as Finished[K];
    }
    return ((await response.json()) as Finished)[kind];
  } catch {
    return null;
  }
}

addEventListener("message", async (e: MessageEvent<WorkerRequest>) => {
  const { url, finishedFolder } = e.data;
  const finishedRead = Promise.all([
    readFinished(finishedFolder, "champions"),
    readFinished(finishedFolder, "traits"),
  ]);
  let response: Response;
  try {
    response = await fetchWatched(url);
  } catch {
    return postMessage({ errorStatus: 0 } satisfies WorkerReply);
  }
  if (!response.ok) {
    return postMessage({ errorStatus: response.status } satisfies WorkerReply);
  }

  try {
    const json = (await response.json()) as RawTftJson;
    const [champions, traits] = await finishedRead;
    const data = trimForPlanner(json, { champions: champions ?? [], traits: traits ?? [] });

    postMessage({
      // without those files the data counts as old after a few hours, and is read again
      lastModified: (champions && traits && response.headers.get("last-modified")) || "",
      data,
    } satisfies WorkerReply);
  } catch {
    postMessage({ errorStatus: -1 } satisfies WorkerReply);
  }
});
