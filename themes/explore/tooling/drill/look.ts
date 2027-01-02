// What the drill looks for on a page. It runs in the page itself, so it can use nothing from outside.

export interface Wanted {
  pictures: string[];
  words: string[];
  choices: string[];
  /** typed into the search over all pages first, "" for nothing */
  search: string;
  /** a picture is pasted first */
  isGiven: boolean;
  /** it is the page of an extension, which comes up in the sheet (src/core/tear.ts): what lies under it doesn't count */
  isInSheet: boolean;
  /** ids that no visitor should see */
  raw: string[];
}

/** what is wrong, each list in words that say where */
export interface Look {
  missing: string[];
  withoutPicture: string[];
  raw: string[];
  broken: string[];
  wide: string[];
  /** a name in the head of a page that the links beside it leave no room */
  squeezed: string[];
  /** what a page around this one in a frame would wait for */
  unfinished: string[];
}

export async function lookAtPage({
  pictures,
  words,
  choices,
  search,
  isGiven,
  isInSheet,
  raw,
}: Wanted): Promise<Look> {
  /** before it looks further down, and until it gives up */
  const STILL_MS = 2000;
  const PATIENCE_MS = 15_000;
  /** for the other names of a page that lacks one: by then everything is loaded */
  const AFTER_MISS_MS = 1500;
  const PICTURE_MS = 6000;
  const STEP_MS = 60;
  const MOST_FOR_DRAWING_MS = 1000;
  /** as far as a picture can be from the name of what it shows */
  const LEVELS = 6;
  const LISTS = "ul, ol, table, tbody, main, nav, body";
  /** what is written like a program there is meant to be */
  const CODE =
    "code, pre, kbd, script, style, noscript, template, #list, #grid, #details, .crumbs, a:has(.folder-icon)";
  /** says back what somebody typed, which here is an id */
  const TYPED = ".search-words-link";

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  /** what comes near the window is there two pictures of the page later, which takes a busy computer a while */
  const drawn = () =>
    Promise.race([
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))).then(
        () => wait(STEP_MS),
      ),
      wait(MOST_FOR_DRAWING_MS),
    ]);

  async function until<Found>(ms: number, find: () => Found | undefined) {
    const end = performance.now() + ms;
    for (;;) {
      const found = find();
      if (found !== undefined || performance.now() > end) {
        return found;
      }
      await wait(STEP_MS);
    }
  }

  const isSeen = (element: Element) =>
    element.checkVisibility({ visibilityProperty: true, opacityProperty: false });
  const saysOf = (element: Element) =>
    ["aria-label", "title", "alt"].map((name) => element.getAttribute(name) ?? "").join(" ");

  /** the page that is looked at; none while its sheet has not come up */
  const pageNow = () => (isInSheet ? document.querySelector("#tear[open]") : document.body);
  /** what scrolls in the sheets that are open, the uppermost last */
  const sheets = () => [...document.querySelectorAll("dialog[open] > .tearsheet__body")];

  /** the innermost elements with the name */
  function holdersOf(name: string) {
    const wanted = name.toLowerCase();
    const has = (text: string | null) => (text ?? "").toLowerCase().includes(wanted);
    return [...(pageNow()?.querySelectorAll("*") ?? [])].filter((element) => {
      if (element.closest("script, style, noscript, template, option") || !isSeen(element)) {
        return false;
      }
      const isInnermost =
        has(element.textContent) && ![...element.children].some((child) => has(child.textContent));
      return isInnermost || has(saysOf(element));
    });
  }

  function showsPicture(element: Element) {
    if (element instanceof HTMLImageElement) {
      return element.complete && element.naturalWidth > 0;
    }
    if (element instanceof HTMLVideoElement || element instanceof HTMLCanvasElement) {
      return true;
    }
    const { maskImage, backgroundImage } = getComputedStyle(element);
    return maskImage.includes("url(") || backgroundImage.includes("url(");
  }

  /** a picture in what holds the name, or around it */
  function hasPicture(holder: Element) {
    let around: Element | null = holder;
    for (let level = 0; around && level < LEVELS && !around.matches(LISTS); level++) {
      if (showsPicture(around) || [...around.querySelectorAll("*")].some(showsPicture)) {
        return true;
      }
      around = around.parentElement;
    }
    return false;
  }

  /** long lists draw the rest of their things when somebody comes near their end */
  async function find(name: string) {
    const there = () => {
      const holders = holdersOf(name);
      return holders.length > 0 ? holders : undefined;
    };
    const hasWaited = missing.length > 0;
    const first = await until(hasWaited ? 0 : STILL_MS, there);
    if (first) {
      return first;
    }
    const end = performance.now() + (hasWaited ? AFTER_MISS_MS : PATIENCE_MS);
    while (performance.now() < end) {
      // a thing of a list lies in a sheet over it, which scrolls by itself
      const box = sheets().at(-1) ?? document.documentElement;
      const isAtEnd = box.scrollTop + box.clientHeight + 2 >= box.scrollHeight;
      box.scrollTo(0, isAtEnd ? 0 : box.scrollTop + box.clientHeight * 2);
      await drawn();
      const holders = there();
      if (holders) {
        return holders;
      }
    }
    return [];
  }

  async function lookFor(name: string, isPictured: boolean) {
    const holders = await find(name);
    if (holders.length === 0) {
      missing.push(name);
      return;
    }
    if (!isPictured) {
      return;
    }
    // pictures further down are loaded only when they come near
    holders[0].scrollIntoView({ block: "center" });
    const isShown = await until(PICTURE_MS, () => holdersOf(name).some(hasPicture) || undefined);
    if (!isShown) {
      withoutPicture.push(name);
    }
  }

  const optionsOf = () =>
    [
      ...document.querySelectorAll(
        "option, [role=option], [role=menuitemradio], .filter-row button",
      ),
    ].map((option) => option.textContent || option.getAttribute("aria-label") || "");

  const NOTHING = /\bundefined\b|\bNaN\b|\[object Object\]|^\?$|^null$/;
  const KEY = /^[a-z][A-Za-z\d]*(?:[._][A-Za-z\d]+)+$/;
  const FILE =
    /^localizedtext_|\.(?:json|png|jpe?g|webp|glb|zip|ogg|webm|mp4|txt|bin|svg|stringtable|exe)$/;
  /** a button in the air as players of fighting games write it: "j.2H" */
  const BUTTONS = /^j\.\d*[A-Z]\d*$/;

  /** a name with a dot that leads to the file of that name */
  function isLinkToFile(holder: Element, text: string) {
    const address = holder.closest("a")?.getAttribute("href") ?? "";
    return (
      text.includes(".") &&
      decodeURI(address)
        .split(/[/=&#]/)
        .includes(text)
    );
  }

  /** the texts that a visitor sees or hears, except names of files */
  function* texts() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? "").trim();
      const holder = node.parentElement;
      if (
        text &&
        holder &&
        !holder.closest(`${CODE}, ${TYPED}`) &&
        !isLinkToFile(holder, text) &&
        isSeen(holder)
      ) {
        yield text;
      }
    }
    for (const element of document.querySelectorAll("[aria-label], [alt]")) {
      const text = (element.getAttribute("aria-label") ?? element.getAttribute("alt") ?? "").trim();
      if (text && !element.closest(CODE) && isSeen(element)) {
        yield text;
      }
    }
  }

  function rawTexts() {
    const ids = new RegExp(`(?<![\\w/])(?:${raw.join("|") || "(?!)"})(?![\\w.])`);
    const isNothing = (text: string) => NOTHING.test(text) || ids.test(text);
    const isKey = (text: string) => KEY.test(text) && !FILE.test(text) && !BUTTONS.test(text);
    const isRaw = (text: string) => isNothing(text) || isKey(text);
    // the makers' own name for something may be there when somebody points at it
    const tooltips = [...document.querySelectorAll("[title]")]
      .filter(isSeen)
      .map((element) => element.getAttribute("title") ?? "");
    const found = [...[...texts()].filter(isRaw), ...tooltips.filter(isNothing)];
    return [...new Set(found.map((text) => text.slice(0, 80)))];
  }

  /** one without an address is only waiting until somebody comes near */
  const brokenPictures = () => [
    ...new Set(
      [...document.querySelectorAll<HTMLImageElement>("img[src], img[srcset]")]
        .filter((image) => image.complete && image.naturalWidth === 0 && isSeen(image))
        .map((image) => image.currentSrc || image.src || image.outerHTML.slice(0, 120)),
    ),
  ];

  /** a long row that scrolls on its own makes nothing wider */
  function isInScroller(element: Element, box: Element) {
    let around = element.parentElement;
    while (around && around !== document.body && around !== box) {
      if (getComputedStyle(around).overflowX !== "visible") {
        return true;
      }
      around = around.parentElement;
    }
    return false;
  }

  /** what makes the page, or a sheet over it, wider than it is */
  function tooWide(box: Element) {
    const { clientWidth, scrollWidth } = box;
    if (scrollWidth <= clientWidth) {
      return [];
    }
    const end = box.getBoundingClientRect().left + clientWidth;
    const wide = [...box.querySelectorAll("*")].filter(
      (element) =>
        element.getBoundingClientRect().right > end + 1 &&
        isSeen(element) &&
        !isInScroller(element, box),
    );
    return [`${scrollWidth} of ${clientWidth}`, ...wide.slice(0, 3).map(nameOf)];
  }

  /** the narrowest that a name of a few letters and the arrow of its list fit into */
  const NAME_PX = 120;
  const squeezedNames = () =>
    [...document.querySelectorAll(".view-header__names")]
      .filter((names) => isSeen(names) && names.getBoundingClientRect().width < NAME_PX)
      .map((names) => names.querySelector("h1, h2")?.textContent ?? names.className);

  async function neverLoaded() {
    const [page] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const isLoaded = await until(PATIENCE_MS, () => page.loadEventEnd > 0 || undefined);
    return isLoaded ? [] : [document.readyState];
  }

  const nameOf = (element: Element) =>
    `${element.localName}.${element.getAttribute("class") ?? ""}`.replaceAll(" ", ".");

  /** most lists have what there is to pick in a sheet of their own (components/ListFilters) */
  async function openFilters() {
    const button = await until(
      PICTURE_MS,
      () => document.querySelector<HTMLElement>(".list-filters__open") ?? undefined,
    );
    button?.click();
  }

  async function searchFor(text: string) {
    const open = { key: "k", ctrlKey: true, bubbles: true, cancelable: true };
    const field = await until(PATIENCE_MS, () => {
      const input = document.querySelector<HTMLInputElement>("[role=dialog] input");
      if (!input) {
        document.body.dispatchEvent(new KeyboardEvent("keydown", open));
      }
      return input ?? undefined;
    });
    if (field) {
      field.value = text;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  /** as somebody does who has just made a screenshot: into the open search, or on the page for it */
  async function pastePicture() {
    const target = await until(
      PATIENCE_MS,
      () => document.querySelector("[role=dialog] input, input[type=file]") ?? undefined,
    );
    const canvas = Object.assign(document.createElement("canvas"), { width: 900, height: 600 });
    canvas.getContext("2d")?.fillRect(80, 60, 300, 300);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File([blob ?? ""], "screenshot.png", { type: "image/png" }));
    target?.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true }));
  }

  if (search) {
    await searchFor(search);
  }
  if (isGiven) {
    await pastePicture();
  }
  const missing: string[] = [];
  const withoutPicture: string[] = [];
  for (const name of pictures) {
    await lookFor(name, true);
  }
  for (const name of words) {
    await lookFor(name, false);
  }
  if (choices.length > 0) {
    await openFilters();
  }
  for (const name of choices) {
    const isOffered = () => optionsOf().some((option) => option.includes(name)) || undefined;
    if (!(await until(PICTURE_MS, isOffered))) {
      missing.push(`${name} (to pick)`);
    }
  }
  // while one page slides to the next, the browser lays both over the scroll bar
  const isSliding = () => document.documentElement.matches(":active-view-transition");
  await until(PICTURE_MS, () => !isSliding() || undefined);
  return {
    missing,
    withoutPicture,
    raw: rawTexts(),
    broken: brokenPictures(),
    wide: [document.documentElement, ...sheets()].flatMap(tooWide),
    squeezed: squeezedNames(),
    unfinished: await neverLoaded(),
  };
}
