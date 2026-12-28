// The addresses of the Extensions page: ?view=extensions, with &show=added, &show=dev,
// &category=<category> or &id=<extension>. Going from one to another stays on the page: the new
// part slides in from the right, and going back slides it out again.
import { signal } from "@preact/signals";
import { extensionsUrl } from "../../../lib/extensions-url";
import { pageUrl } from "../../../lib/page-url";

export interface StoreAddress {
  /** one extension's page */
  id?: string;
  /** the ones the visitor added, or developer mode */
  show?: "added" | "dev";
  category?: string;
}

/** the part of the page that is open */
export const openPart = signal<StoreAddress>(read());

function read(): StoreAddress {
  const params = new URLSearchParams(location.search);
  const show = params.get("show");
  return {
    id: params.get("id") ?? undefined,
    show: show === "added" || show === "dev" ? show : undefined,
    category: params.get("category") ?? undefined,
  };
}

export function storePageUrl({ id, show, category }: StoreAddress = {}) {
  const parts = Object.entries({ id, show, category }).filter(([, value]) => value);
  const query = parts.map(([name, value]) => `&${name}=${encodeURIComponent(String(value))}`);
  return extensionsUrl() + query.join("");
}

/** the address of an extension's own page */
export const ownPageUrl = (id: string) =>
  `${extensionsUrl().replace("view=extensions", "view=ext")}&id=${id}`;

/** opens a part of the page */
export function goTo(address: StoreAddress) {
  history.replaceState({ ...history.state, storeScroll: scrollY }, "");
  history.pushState({ storeDepth: depthNow() + 1 }, "", pageUrl(storePageUrl(address)));
  show(address, "forward", 0);
}

/** a plain click on a link of the page opens its part here; any other click is the browser's */
export function goByClick(address: StoreAddress) {
  return (event: MouseEvent) => {
    const opensElsewhere = event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey;
    if (!opensElsewhere) {
      event.preventDefault();
      goTo(address);
    }
  };
}

/** follows Back and Forward */
export function followHistory(signalOff: AbortSignal) {
  let depth = depthNow();
  addEventListener(
    "popstate",
    () => {
      const direction = depthNow() < depth ? "back" : "forward";
      depth = depthNow();
      show(read(), direction, history.state?.storeScroll ?? 0);
    },
    { signal: signalOff },
  );
  const stopFollowing = openPart.subscribe(() => {
    depth = depthNow();
  });
  signalOff.addEventListener("abort", stopFollowing);
}

const depthNow = () => Number(history.state?.storeDepth ?? 0);

function show(address: StoreAddress, direction: "forward" | "back", scrollTop: number) {
  const change = async () => {
    openPart.value = address;
    // preact draws in a microtask; the new part must be there before the slide starts
    await new Promise((resolve) => setTimeout(resolve));
    scrollTo({ top: scrollTop, behavior: "instant" });
  };
  const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (isStill || !document.startViewTransition) {
    change();
    return;
  }
  document.documentElement.dataset.storeSlide = direction;
  document.startViewTransition(change).finished.finally(() => {
    delete document.documentElement.dataset.storeSlide;
  });
}
