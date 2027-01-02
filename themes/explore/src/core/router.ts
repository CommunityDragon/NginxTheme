// The router of the pages that extensions have (contributes.routes): each comes up in a sheet over the page one is on,
// and has its address behind the # of that: "/lol/#/champions/ahri", "/val/latest/game/#/cdn/docs". Which extension an
// address means depends on the game one is in (lib/route-address.ts has the rules, virtual:cd-routes the table).
//
// An extension reads and writes the address of its view, "?view=numbers&champion=ahri" (lib/page-address.ts). Links and
// bookmarks with such an address still work: they become the route at the start, and on the way to it.
//
// This part is on every page and only knows which page is open. The sheet, and what runs in it, is tear.ts, which comes
// when the page has nothing else to do, or with the first press.
import table from "virtual:cd-routes";
import type { PageRoute } from "../api/types";
import { pageAddress, setPageAddress } from "../lib/page-address";
import { pageUrl, setRoutes, withoutBase } from "../lib/page-url";
import { fromRoute, isRoute, type PageParts, type RouteEntry, toRoute } from "../lib/route-address";
import { htmlClasses } from "./dom";
import type { Host } from "./ext/host";

/** the page of an extension that is open */
export interface OpenPage {
  entry: RouteEntry;
  /** the address of its view, in the folder that it reads */
  address: PageParts;
  /** the same for everything that one visit of the extension shows: it follows the address itself from one to the
   *  other */
  key: string;
}

/** what an entry of the browser's history keeps of it */
interface EntryState {
  /** how many pages are before it (lib/view-pages.ts) */
  viewDepth?: number;
  /** for a thing of a list, the list it came up over */
  viewUnder?: number;
  /** how many of them the page under the sheet has; none when the address was opened with the sheet */
  tearUnder?: number;
}

const entryNow = (): EntryState => history.state ?? {};

/** whether a sheet (lib/sheet-switch.ts) or the phone's menu (src/extensions/navmenu) is open that is no page */
const isInSheet = () => {
  const { sheets, mm: isInMenu } = history.state ?? {};
  return Boolean(sheets?.length || isInMenu);
};

/** undefined when it did not come; the next page asks again */
const loadTear = () => import("./tear").catch(() => undefined);

/** a run-time extension joins (window.CDE) */
export function addRoutes(owner: string, routes: PageRoute[] = []) {
  table.routes = [...table.routes, ...routes.map((route) => ({ view: owner, ...route, owner }))];
}

export function startRouter(host: Host) {
  const { CD } = host;
  let open: OpenPage | undefined;
  /** on the way back to the page under the sheet, which takes the browser a moment */
  let isLeaving = false;
  /** the address that was followed last */
  let followed = "";

  setRoutes(table);
  setPageAddress({
    now: () => {
      const here = read();
      return (open && here?.key !== open.key ? open.address : here?.address) ?? location;
    },
    write,
  });

  /** the page that the address means; none for that of an extension that is off */
  function read(pathname = CD.pathname, hash = location.hash): OpenPage | undefined {
    const found = fromRoute(table, { pathname, hash });
    if (!found || CD.disabledExtensions[found.entry.owner]) {
      return undefined;
    }
    const { entry, thing, address } = found;
    const key = [entry.owner, entry.view, address.pathname, entry.here && thing].join(" ");
    return { entry, address, key };
  }

  /** what the page shows has changed: a view writes its own address. Not one that is on its way out */
  function write(url: string) {
    const here = read();
    if (!open || !here || here.key !== open.key) {
      return;
    }
    const { pathname, search, hash } = here.address;
    const next = new URL(url, location.origin + pathname + search + hash);
    const route = toRoute(table, {
      pathname: withoutBase(next.pathname),
      search: next.search,
      hash: next.hash,
    });
    if (route) {
      history.replaceState(history.state, "", location.pathname + location.search + route);
    }
  }

  /** Back and Forward, and everything that opens or closes here */
  function follow(event: PopStateEvent) {
    followed = location.href;
    isLeaving = false;
    const next = read();
    if (next?.key === open?.key) {
      open = next;
      return;
    }
    if (open) {
      // the page that goes must not take the address of the other for its own
      event.stopImmediatePropagation();
    }
    open = next;
    show(event.hasUAVisualTransition);
  }

  async function show(isMoved = false) {
    const page = open;
    const tear = await loadTear();
    if (tear) {
      tear.showPage(host, { page, isMoved, isStill: () => open === page });
    } else if (page) {
      host.failPage(page.entry.owner);
    } else {
      // the sheet that stood there from the first paint on
      htmlClasses.remove("has-route");
    }
  }

  /** opens the page that an address means over this one; false when that address has to be loaded */
  function openOver(url: string) {
    const target = new URL(pageUrl(url), location.href);
    if (target.origin !== location.origin || !isRoute(target.hash)) {
      return false;
    }
    const folder = withoutBase(target.pathname);
    const here = read(CD.pathname, target.hash);
    const there = read(folder, target.hash);
    const isAnywhere = folder === "/" && !here?.entry.games && !here?.entry.here;
    if (!here || (!isAnywhere && here.key !== there?.key)) {
      return false;
    }
    if (target.hash !== location.hash) {
      enter(here, target.hash);
    }
    return true;
  }

  /** to another part or thing of the page that is open, by the plain hash of its view: "#channels" */
  function openPart(hash: string) {
    const { pathname, search } = pageAddress.now();
    const route = toRoute(table, { pathname, search, hash });
    const page = route && read(CD.pathname, route);
    if (page && route !== location.hash) {
      enter(page, route);
    }
  }

  /** a new entry of the history; a sheet or a menu that was open, and had one of its own, leaves that to it */
  function enter(page: OpenPage, hash: string) {
    const { viewDepth = 0, viewUnder, tearUnder } = entryNow();
    const isSame = page.key === open?.key;
    const entry = {
      viewScroll: 0,
      viewDepth: viewDepth + 1,
      viewUnder: isSame ? (viewUnder ?? viewDepth) : undefined,
      tearUnder: open ? tearUnder : viewDepth,
    };
    const url = location.pathname + location.search + hash;
    if (!open && isInSheet()) {
      history.replaceState(entry, "", url);
    } else {
      history.pushState(entry, "", url);
    }
    dispatchEvent(new PopStateEvent("popstate", { state: entry }));
  }

  /** back to the page under the sheet, however many were opened in it */
  function close() {
    const { viewDepth = 0, tearUnder } = entryNow();
    if (!open || isLeaving) {
      return;
    }
    if (tearUnder === undefined) {
      history.replaceState(null, "", location.pathname + location.search);
      dispatchEvent(new PopStateEvent("popstate"));
      return;
    }
    isLeaving = true;
    history.go(tearUnder - viewDepth);
  }

  /** an address from before there were routes */
  function takeOldAddress() {
    const { search, hash } = location;
    const route = toRoute(table, { pathname: CD.pathname, search, hash });
    if (route && read(CD.pathname, route)) {
      history.replaceState(history.state, "", location.pathname + route);
    }
  }

  function start() {
    takeOldAddress();
    // before every other: see follow
    addEventListener("popstate", follow, { capture: true });
    // Safari may say only this of an address that is opened from outside: typed, or a link in another app
    addEventListener("hashchange", ({ newURL }) => {
      if (newURL !== followed) {
        dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
      }
    });
    document.addEventListener("click", (event) => {
      const link = linkOf(event);
      const isPlain = event.button === 0 && !(event.ctrlKey || event.metaKey || event.shiftKey);
      if (!link || !isPlain || event.defaultPrevented || link.target) {
        return;
      }
      const url = hrefOf(link);
      if (url.startsWith("#") && !isRoute(url) && link.closest("#tear")) {
        event.preventDefault();
        openPart(url);
      } else if (openOver(url)) {
        event.preventDefault();
      } else if (isInSheet() && !url.startsWith("#") && !link.hasAttribute("download")) {
        // the next page takes the entry of the sheet or the menu: Back then leads to the page under it
        event.preventDefault();
        location.replace(link.href);
      }
    });
    for (const type of ["pointerover", "pointerdown", "focusin"]) {
      document.addEventListener(type, prefetch, { passive: true });
    }

    open = read();
    if (open) {
      show();
    } else {
      htmlClasses.remove("has-route");
      import("./seo").then(({ seo }) => seo(CD, host.route));
    }
  }

  /** what a link leads to is there when it is pressed */
  function prefetch(event: Event) {
    const link = linkOf(event);
    const url = link && pageUrl(hrefOf(link));
    const start = url ? url.indexOf("#/") : -1;
    const page =
      url && start >= 0
        ? read(withoutBase(url.slice(0, start)) || CD.pathname, url.slice(start))
        : undefined;
    if (page && page.key !== open?.key) {
      loadTear();
      host.load(page.entry.owner)?.catch(() => undefined);
    }
  }

  return {
    start,
    close,
    /** says whether it opened over this page */
    navigate: (url: string) => {
      const isOver = openOver(url);
      if (!isOver) {
        location.assign(pageUrl(url));
      }
      return isOver;
    },
  };
}

const linkOf = (event: Event) =>
  (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");

const hrefOf = (link: HTMLAnchorElement) => link.getAttribute("href") ?? "";
