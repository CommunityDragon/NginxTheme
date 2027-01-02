// The addresses of the Extensions page: ?view=extensions, with &show=added, &show=dev,
// &category=<category> or &id=<extension>. Going from one to another stays on the page: the new
// part slides in from the right, and going back slides it out again.
import { signal } from "@preact/signals";
import { extensionsUrl } from "../../../lib/extensions-url";
import { addressWords, pageAddress } from "../../../lib/page-address.ts";
import { newPage, pageDepth, scrollBack, slideTo, toTop } from "../../../lib/view-pages";

export interface StoreAddress {
  /** one extension's page */
  id?: string;
  /** the ones the visitor added, or developer mode */
  show?: "added" | "dev";
  category?: string;
}

/** the part of the page that is open */
export const openPart = signal<StoreAddress>({});

function read(): StoreAddress {
  const params = addressWords();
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
  newPage();
  pageAddress.write(storePageUrl(address));
  depth = pageDepth();
  slideTo("forward", () => show(address), toTop);
}

const show = (address: StoreAddress) => {
  openPart.value = address;
};

/** the browser's history of the page, to tell Back from Forward */
let depth = 0;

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

/** shows what the address says, and follows Back and Forward */
export function followHistory(ended: AbortSignal) {
  depth = pageDepth();
  show(read());
  addEventListener(
    "popstate",
    () => {
      const direction = pageDepth() < depth ? "back" : "forward";
      depth = pageDepth();
      slideTo(direction, () => show(read()), scrollBack);
    },
    { signal: ended },
  );
}
