// A file that is no list of things (lib/file-library has those): it is loaded when something needs it, and says
// how far it is.
import { type ReadonlySignal, signal } from "@preact/signals";
import type { ListStatus } from "./list-state.ts";
import { ServiceError } from "./service.ts";

export interface OneFile<Content> {
  /** undefined until it is there */
  content: ReadonlySignal<Content | undefined>;
  /** `none`: the server does not have it */
  status: ReadonlySignal<ListStatus>;
  /** loads it, once; one that failed is asked for again */
  want: () => void;
}

const NOT_FOUND = 404;

/** `load` asks the server for it, until the view has `ended` */
export function createOneFile<Content>(
  load: () => Promise<Content>,
  ended: AbortSignal,
): OneFile<Content> {
  const content = signal<Content | undefined>(undefined);
  const status = signal<ListStatus>("waiting");
  let isAsked = false;

  async function want() {
    if (isAsked) {
      return;
    }
    isAsked = true;
    status.value = "waiting";
    try {
      content.value = await load();
      status.value = "done";
    } catch (error) {
      const isMissing = error instanceof ServiceError && error.status === NOT_FOUND;
      isAsked = isMissing;
      if (!ended.aborted) {
        status.value = isMissing ? "none" : "failed";
      }
    }
  }

  return { content, status, want };
}
