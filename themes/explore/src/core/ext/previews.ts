// The preview in the details panel: what the button there leads to, a page of an extension, in small (the actions with
// `preview`, api/types.ts). The extension draws it (definePreview) and reads from its address what to show, as its page
// does. What the visitor picks in it is in that address too, so the button leads to just that.
//
// It stays while one goes from file to file: the next one is only another address, or none for a file that has no
// preview, over which it waits out of sight. It starts once somebody sees it and the page has nothing else to do.
import table from "virtual:cd-routes";
import { effect, signal } from "@preact/signals-core";
import type { PageApi, PreviewedAction } from "../../api/types";
import { inIdleTime } from "../../lib/idle";
import type { PageAddress } from "../../lib/page-address";
import {
  fromRoute,
  isRoute,
  type PageParts,
  type RouteEntry,
  toRoute,
} from "../../lib/route-address";
import { routeOf } from "../route";
import type { Host } from "./host";
import { openPreview } from "./runtime";
import { PLACES } from "./tables";

type OnLink = Parameters<PageApi["preview"]>[1];

/** the preview that is there */
interface Shown {
  owner: string;
  /** the folder that its page reads: another one takes another preview */
  folder: string;
  /** the link it was asked for with */
  href: string;
  /** another extension draws it, which the one that was asked left it to */
  isInstead?: boolean;
  /** what it shows now */
  address: PageParts;
  onLink: OnLink;
  ended: AbortController;
  /** its address asks for something else */
  follow?: () => void;
}

let shown: Shown | undefined;

/** it is in sight, and no page is open over it */
const isSeen = signal(false);
let isWatched = false;

export function showPreview(host: Host, action: PreviewedAction | undefined, onLink: OnLink) {
  watch();
  const page = action && fromRoute(table, { pathname: host.CD.pathname, hash: action.href });
  if (!action || !page) {
    return;
  }
  const { address } = page;
  const isOther = shown?.owner !== action.ext || shown.folder !== address.pathname;
  if (!shown || isOther || (shown.isInstead && shown.href !== action.href)) {
    const last = shown;
    shown = undefined;
    last?.ended.abort();
    open(host, page.entry, {
      owner: action.ext,
      folder: address.pathname,
      href: action.href,
      address,
      onLink,
      ended: new AbortController(),
    });
    return;
  }

  shown.onLink = onLink;
  if (shown.href === action.href) {
    // back at what it was: with what was picked since
    onLink(linkOf(shown.address));
  } else {
    shown.href = action.href;
    shown.address = address;
    shown.follow?.();
  }
}

async function open(host: Host, { owner, view }: RouteEntry, mine: Shown) {
  const { folder, ended } = mine;
  const { signal: gone } = ended;
  shown = mine;
  const leave = (instead?: string) => {
    if (shown === mine) {
      const page = instead ? pageAt(host, instead) : undefined;
      shown = undefined;
      if (page) {
        const { entry, address } = page;
        open(host, entry, { ...mine, address, isInstead: true, ended: new AbortController() });
      }
      mine.onLink(page && linkOf(page.address));
    }
    ended.abort();
  };
  gone.addEventListener("abort", () => leave(), { once: true });

  await whenSeen(gone);
  await new Promise<number>(inIdleTime);
  const module = await host.load(owner)?.catch(() => undefined);
  if (gone.aborted) {
    return;
  }
  if (!module?.preview) {
    leave();
    return;
  }
  const { href } = mine;
  try {
    mine.follow = await openPreview(host, owner, module, routeOf(folder, view), {
      address: addressOf(mine),
      isSeen,
      leave,
      ended,
    });
  } catch (error) {
    console.error(`[cd] preview ${owner}`, error);
    return;
  }
  if (mine.href !== href) {
    // another file was chosen meanwhile
    mine.follow?.();
  }
}

/** the page that a view's address is of, unless the visitor turned it off */
function pageAt({ CD }: Host, url: string) {
  const { pathname, search, hash } = new URL(url, location.href);
  const route = toRoute(table, { pathname, search, hash });
  const page = route && fromRoute(table, { pathname: CD.pathname, hash: route });
  return page && !CD.disabledExtensions[page.entry.owner] ? page : undefined;
}

/** the address of its page, which is nowhere but in the button */
function addressOf(mine: Shown): PageAddress {
  return {
    now: () => mine.address,
    write(url) {
      const { pathname, search, hash } = mine.address;
      const next = new URL(url, location.origin + pathname + search + hash);
      mine.address = { pathname: next.pathname, search: next.search, hash: next.hash };
      if (shown === mine) {
        mine.onLink(linkOf(mine.address));
      }
    },
  };
}

const linkOf = (address: PageParts) => toRoute(table, address);

// ---- who sees it --------------------------------------------------------------------------------------

function watch() {
  const place = document.querySelector(PLACES.preview.at);
  if (isWatched || !place) {
    return;
  }
  isWatched = true;
  let isInView = false;
  const look = () => {
    isSeen.value = isInView && !isRoute(location.hash);
  };
  new IntersectionObserver((entries) => {
    isInView = entries.at(-1)?.isIntersecting === true;
    look();
  }).observe(place);
  addEventListener("popstate", look);
  // the router keeps the event of a page that closes to itself
  document.getElementById("tear")?.addEventListener("close", look);
}

/** until somebody sees it, or it is `gone` */
const whenSeen = (gone: AbortSignal) =>
  new Promise<void>((resolve) => {
    const stop = effect(() => {
      if (isSeen.value) {
        resolve();
      }
    });
    gone.addEventListener("abort", () => resolve(), { once: true });
    gone.addEventListener("abort", stop, { once: true });
  });
