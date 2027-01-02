// The search as signals: what is asked, what was found and how it stands. The answer before stays up
// until the next one is in, so the page does not jump while someone types.

import { signal } from "@preact/signals";
import { pageAddress } from "../../../lib/page-address.ts";
import { pageUrl } from "../../../lib/page-url";
import { ServiceError } from "../../../lib/service";
import { viewRoot } from "../../../lib/view-root.ts";
import { addressOf, isTooShort, type Query, queryInAddress } from "./query";
import { type FoundPage, find } from "./service";

/** how long typing pauses before it searches */
const TYPING_PAUSE_MS = 250;
const NOT_FOUND = 404;
/** too many searches: this visitor's, and everyone's */
const BUSY = [429, 503];

/** how the search stands: nothing asked, too few letters, waiting, answered, or why it failed */
export type Status = "idle" | "short" | "waiting" | "done" | "missing" | "crowded" | "failed";

/** the page's search */
export type Search = ReturnType<typeof createSearch>;

/** the search of one patch, starting with the one in the address */
export function createSearch(patch: string, ended: AbortSignal) {
  const query = signal<Query>(queryInAddress());
  const found = signal<FoundPage | null>(null);
  const status = signal<Status>("idle");
  const isLoadingMore = signal(false);
  let pause = 0;
  let running: AbortController | undefined;

  function stop() {
    clearTimeout(pause);
    running?.abort();
    isLoadingMore.value = false;
  }

  /** searches for `change` on top of the query now: at once, or after a pause in the typing */
  function ask(change: Partial<Query>, isTyping = false) {
    query.value = { ...query.value, ...change };
    pageAddress.write(addressOf(query.value));
    stop();
    if (isTooShort(query.value.text)) {
      status.value = query.value.text.trim() ? "short" : "idle";
      found.value = null;
      return;
    }
    status.value = "waiting";
    pause = window.setTimeout(run, isTyping ? TYPING_PAUSE_MS : 0);
  }

  async function run() {
    running = new AbortController();
    const { signal: stopped } = running;
    try {
      const page = await find(patch, query.value, stopped);
      if (!stopped.aborted) {
        found.value = page;
        status.value = "done";
      }
    } catch (error) {
      if (!stopped.aborted) {
        found.value = null;
        status.value = statusOf(error);
      }
    }
  }

  /** the next files, after those there */
  async function more() {
    const shown = found.value;
    if (!shown?.next || isLoadingMore.value || status.value !== "done") {
      return;
    }
    running = new AbortController();
    const { signal: stopped } = running;
    isLoadingMore.value = true;
    try {
      const page = await find(patch, query.value, stopped, shown.next);
      if (!stopped.aborted) {
        found.value = { ...page, files: [...shown.files, ...page.files] };
      }
    } catch {
      // the button stays, to press again
    }
    if (!stopped.aborted) {
      isLoadingMore.value = false;
    }
  }

  ended.addEventListener("abort", stop, { once: true });
  ask({});
  return { patch, query, found, status, isLoadingMore, ask, more };
}

function statusOf(error: unknown): Status {
  if (error instanceof ServiceError && error.status === NOT_FOUND) {
    return "missing";
  }
  return error instanceof ServiceError && BUSY.includes(error.status) ? "crowded" : "failed";
}

/** the same search on another patch ("lol/pbe") */
export const searchOn = (patch: string, query: Query) =>
  pageUrl(`${viewRoot(patch)}${addressOf(query)}`);
