// Loads what a page or a list is about, as soon as it is about something else.
import { effect, type ReadonlySignal, signal, untracked } from "@preact/signals";
import { isMissing } from "./files";

/** `none`: the patch has no such thing */
export type Status = "waiting" | "done" | "none" | "failed";

/** `subject` is another text for everything there is to load, "" for nothing; `find` says whether it is there */
export function createLoading(
  subject: ReadonlySignal<string>,
  find: (stopped: AbortSignal) => Promise<boolean>,
  ended: AbortSignal,
) {
  const status = signal<Status>("waiting");
  let running = new AbortController();

  async function load() {
    running.abort();
    running = new AbortController();
    const stopped = AbortSignal.any([running.signal, ended]);
    status.value = "waiting";
    try {
      const isFound = await find(stopped);
      if (!stopped.aborted) {
        status.value = isFound ? "done" : "none";
      }
    } catch (error) {
      if (!stopped.aborted) {
        status.value = isMissing(error) ? "none" : "failed";
      }
    }
  }
  effect(() => {
    if (subject.value === "") {
      running.abort();
    } else {
      untracked(() => {
        load();
      });
    }
  });

  return { status, load };
}
