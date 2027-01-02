// The places (runtime chunk only): where an extension's ext.page.render, mount, claim, move and
// style put things in the page, each undone when the extension's signal aborts (it is turned off,
// or its setup threw). tables.ts has the places; the build checks every manifest's
// contributes.places against it (tooling/extensions/manifest-check.ts).
// src/extensions/README.md#where-an-extension-can-put-things says what each place is for.
import { Component, type ComponentChildren, h, render as preactRender } from "preact";
import type {
  BoxOptions,
  OwnedPlace,
  PageApi,
  Place,
  RenderOptions,
  StackPlace,
} from "../../api/types";
import type { Entry } from "./compile";
import { fail, switchOffNow } from "./registry";
import { PLACES, type PlaceSpec } from "./tables";

/** the order of a place nobody declared (an error in development) */
const UNDECLARED_ORDER = 500;

/** owned place -> the extension that claimed it */
const owners = new Map<OwnedPlace, string>();
/** a box -> its place and order, for putting the next box of that place in order */
const orders = new WeakMap<Node, [StackPlace, number]>();
/** how many fresh trees an element has had: each gets its own key */
const freshCounts = new WeakMap<Element, number>();

/** what ext.page needs to know about the extension */
interface Owner {
  id: string;
  entry: Entry | undefined;
  /** what of it runs: always, or for a while one of its pages (core/tear.ts) or a preview of one (previews.ts) */
  part: "always" | "page" | "preview";
  signal: AbortSignal;
}

/** ext.page for one extension: whatever it does is undone, last first, when its signal aborts;
 *  after that (an await that comes back late) it does nothing */
export function placesApi({ id, entry, part, signal }: Owner): Omit<PageApi, "preview"> {
  const undo: (() => void)[] = [];
  const claimed = new Map<OwnedPlace, HTMLElement>();
  /** what it mounted or claimed: it renders only into these */
  const roots = new Set<Element>();
  const rendered = new Set<Element>();
  /** claimed places still holding core's nodes: the first render empties them, so preact can't
   *  reuse (and change) the nodes that go back when it turns off */
  const untouched = new Set<Element>();
  signal.addEventListener(
    "abort",
    () => {
      // what it did, last first; then any tree still up (one rendered outside its places, which
      // production only logs)
      for (const step of [...undo.reverse(), () => unrender()]) {
        try {
          step();
        } catch (e) {
          console.error(`[cd] extension ${id}`, e);
        }
      }
      undo.length = 0;
    },
    { once: true },
  );

  /** the place's element, after checking the extension may use it */
  function placeElement(place: Place) {
    const spec = PLACES[place];
    if (!spec) {
      fail(id, `no place ${place}`);
      return null;
    }
    if (entry?.places?.[place] === undefined) {
      fail(id, `place ${place} is not in its manifest's contributes.places`);
    }
    if (spec.for && spec.for !== part) {
      fail(id, `place ${place} is only for a ${spec.for} of an extension, while that is there`);
    }
    const element = document.querySelector<HTMLElement>(spec.at);
    if (!element && !spec.optional) {
      fail(id, `place ${place}: ${spec.at} is not in the page`);
    }
    return element;
  }

  function mount<Tag extends keyof HTMLElementTagNameMap = "div">(
    place: StackPlace,
    options: BoxOptions<Tag> = {},
  ): HTMLElementTagNameMap[Tag] {
    // 1. the box, with the place's classes and its own
    const box = document.createElement(options.tag || ("div" as Tag));
    const spec = PLACES[place];
    const className = `${spec?.box || ""} ${options.class || ""}`.trim();
    if (className) {
      box.className = className;
    }
    if (options.id) {
      box.id = options.id;
    }

    // 2. into the place, in order (unless it is off already); out again when it turns off
    if (signal.aborted) {
      return box;
    }
    const anchor = placeElement(place);
    if (anchor && spec) {
      insert(box, place, entry?.places?.[place]?.order ?? UNDECLARED_ORDER, anchor, spec);
    }
    roots.add(box);
    undo.push(() => {
      unrender(box);
      box.remove();
      roots.delete(box);
    });
    return box;
  }

  function claim(place: OwnedPlace, options: { class?: string } = {}): HTMLElement {
    // 1. one owner at a time (claiming it again returns it); none once it is off
    const mine = claimed.get(place);
    if (mine) {
      return mine;
    }
    if (signal.aborted) {
      return document.createElement("div");
    }
    const owner = owners.get(place);
    if (owner) {
      fail(id, `place ${place} is ${owner}'s`);
    }

    // 2. what core put there, to put back when the extension turns off
    const element = placeElement(place) || document.createElement("div");
    const spec = PLACES[place];
    const { className, hidden } = element;
    const children = spec?.keep === false ? [] : [...element.childNodes];
    if (options.class) {
      element.classList.add(...options.class.split(/\s+/).filter(Boolean));
    }

    // 3. it is the extension's until then
    owners.set(place, id);
    claimed.set(place, element);
    roots.add(element);
    if (children.length) {
      untouched.add(element);
    }
    undo.push(() => {
      unrender(element);
      if (spec?.keep !== false) {
        element.replaceChildren(...children);
      }
      element.className = className;
      element.hidden = hidden;
      owners.delete(place);
      claimed.delete(place);
      roots.delete(element);
      untouched.delete(element);
    });
    return element;
  }

  function render(
    target: Place | Element,
    children: ComponentChildren,
    options: RenderOptions = {},
  ): HTMLElement {
    // 1. the element: the one given, or the place's (claimed, or a new box); none once it is off,
    //    since what it renders after that (an await that comes back late) has no undo
    const element = (
      typeof target !== "string" ? target : placeBox(target, options)
    ) as HTMLElement;
    if (signal.aborted) {
      return element;
    }
    if (![...roots].some((root) => root.contains(element))) {
      fail(id, "ext.page.render into an element that is not in one of its places");
    }

    // 2. the tree, in place of core's nodes on the first render; a fresh one gets a new key
    if (untouched.delete(element)) {
      element.replaceChildren();
    }
    let key = freshCounts.get(element) || 0;
    if (options.fresh) {
      key += 1;
      freshCounts.set(element, key);
    }
    preactRender(h(Boundary, { id, key }, children), element);
    rendered.add(element);
    return element;
  }

  /** render's element for a place: the claimed element, or a new box */
  function placeBox(place: Place, options: RenderOptions) {
    return PLACES[place]?.kind === "owned"
      ? claim(place as OwnedPlace, options)
      : mount(place as StackPlace, options);
  }

  /** takes down the trees render() put in the element (all of them, without one), inner trees
   *  first: unmounting an outer tree takes an inner one out of the page without its cleanups */
  function unrender(element?: Element) {
    const trees = [...rendered].filter((each) => !element || element.contains(each));
    for (const each of trees.sort((a, b) => depth(b) - depth(a))) {
      preactRender(null, each);
      rendered.delete(each);
    }
  }

  function move(element: Element, parent: Element, before: Node | null = null) {
    if (signal.aborted) {
      return;
    }
    const { parentNode, nextSibling } = element;
    parent.insertBefore(element, before);
    undo.push(() => {
      if (parentNode) {
        parentNode.insertBefore(
          element,
          nextSibling?.parentNode === parentNode ? nextSibling : null,
        );
      } else {
        element.remove();
      }
    });
  }

  function style(css = "") {
    const sheet = document.createElement("style");
    sheet.textContent = css;
    if (!signal.aborted) {
      document.head.append(sheet);
      undo.push(() => sheet.remove());
    }
    return {
      set: (text: string) => {
        sheet.textContent = text;
      },
    };
  }

  return { render, mount, claim, move, style };
}

/** how many ancestors the element has: an inner tree's element has more */
function depth(element: Element) {
  let count = 0;
  for (let node = element.parentNode; node; node = node.parentNode) {
    count += 1;
  }
  return count;
}

/**
 * Puts a box of a stack place in order among that place's boxes, after those of the same order;
 * the first goes at the end of the place's element (at its start, `first`; right after it,
 * `after`).
 */
function insert(box: Element, place: StackPlace, order: number, anchor: Element, spec: PlaceSpec) {
  orders.set(box, [place, order]);
  let last: Node | null = null;
  for (let node = spec.after ? anchor.nextSibling : anchor.firstChild; node; ) {
    const [nodePlace, nodeOrder] = orders.get(node) || [];
    if (nodePlace === place && nodeOrder !== undefined) {
      if (nodeOrder > order) {
        node.parentNode?.insertBefore(box, node);
        return;
      }
      last = node;
    }
    node = node.nextSibling;
  }
  if (last) {
    last.parentNode?.insertBefore(box, last.nextSibling);
  } else if (spec.after) {
    anchor.after(box);
  } else if (spec.first) {
    anchor.prepend(box);
  } else {
    anchor.append(box);
  }
}

/** what an extension renders: an error in it is logged and shows nothing, instead of taking the
 *  page's other trees down with it, and then turns the extension off (once preact is done) */
class Boundary extends Component<
  { id: string; children?: ComponentChildren },
  { failed?: boolean }
> {
  componentDidCatch(error: unknown) {
    const { id } = this.props;
    console.error(`[cd] extension ${id}`, error);
    this.setState({ failed: true });
    setTimeout(() => switchOffNow(id));
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
