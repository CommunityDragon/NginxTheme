// Loads the files that a page of a view needs, and says when all of them are there: a page waits for all it
// shows, so that nothing on it moves later.
import { computed, effect, type ReadonlySignal, signal } from "@preact/signals";

/** what is loaded, and for what */
export interface FileLoadingOptions<Kind> {
  /** the files the page needs, which can become more when the first ones are there */
  needed: ReadonlySignal<Kind[]>;
  loaded: ReadonlySignal<ReadonlySet<Kind>>;
  want: (kind: Kind) => Promise<void>;
  /** the page: another value for each one */
  page: ReadonlySignal<unknown>;
}

/** loads as soon as something is missing, until the view has `ended` */
export function createFileLoading<Kind>(options: FileLoadingOptions<Kind>, ended: AbortSignal) {
  const { needed, loaded, want, page } = options;
  const isFailed = signal(false);
  const missing = computed(() => needed.value.filter((kind) => !loaded.value.has(kind)));

  async function load() {
    const wanted = page.peek();
    isFailed.value = false;
    try {
      while (missing.peek().length > 0) {
        await Promise.all(missing.peek().map(want));
      }
    } catch {
      isFailed.value = !ended.aborted && page.peek() === wanted;
    }
  }
  effect(() => {
    if (missing.value.length > 0) {
      load();
    }
  });

  return { isReady: computed(() => missing.value.length === 0), isFailed, load };
}
