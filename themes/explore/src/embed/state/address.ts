// The address of what shows in the frame. The view reads and writes this one in place of the page's own, whose
// history is that of the page around the frame. The link to the full page has what it says now.
import { computed, signal } from "@preact/signals";
import { fullPageOf } from "../../lib/embed-address";
import type { PageAddress } from "../../lib/page-address";

export function createKeptAddress({ origin, pathname, search, hash }: Location) {
  /** the full page's */
  const kept = signal(fullPageOf(origin + pathname + search + hash));

  const address: PageAddress = {
    now: () => new URL(kept.peek()),
    write(url) {
      kept.value = new URL(url, kept.peek()).href;
    },
  };
  return { address, fullPage: computed(() => kept.value) };
}
