// Body of /.theme/v5/i18n/<lang>.<hash>.js. The build wraps it as
// (function(L){ ...this... })(dict), so L is the language's dictionary. boot.ts document.write()s
// it as a blocking <script> from <head> for non-English visitors, so it runs before a single byte
// of <body> is parsed.
//
// It sets up, in order: 1. CD.dictionary and the .is-dictionary-loading class; 2. the language's
// CSS; 3. the --t-* labels for what nginx renders itself; 4. the observer that translates [data-i]
// / [data-ia] elements as the parser inserts them; 5. the final sweep on DOMContentLoaded.
//
// No-flash guarantee: the observer below sees every element the parser inserts. Mutation observer
// callbacks are microtasks, and a microtask checkpoint always runs before the browser's next
// rendering opportunity, so English text in [data-i] nodes is swapped before it can be painted.
// It stops at <h1 id=path> (the start of nginx's listing, which can be huge), CD.enhanceListing()
// turns it back on for nginx-after.html, and DOMContentLoaded does a final sweep and disconnects.
export {};

declare const L: Record<string, string>;

const doc = document;
const html = doc.documentElement;
const CD = window.CD;
// CD.L: the same object under its old name, which scripts outside this repo still read
CD.dictionary = CD.L = L;
// the menus' descriptions are in the lazy dictionary (CD.lazyDictionaryUrl): hidden until core
// merges it (core/ext/lazy-dict.ts)
html.classList.add("is-dictionary-loading");

// this language's rules from src/i18n/lang.css (fonts, tracking, the .is-dictionary-loading rule),
// the build puts them under "~css"; added before <body> is parsed, so the first paint already has
// them
if (L["~css"]) {
  doc.head.append(Object.assign(doc.createElement("style"), { textContent: L["~css"] }));
}

// labels nginx renders itself (parent row, column heads) are replaced through CSS
// content: var(--t-*)
const labelKeys: Record<string, string> = {
  up: "list.parent",
  name: "fileExplorer.name",
  size: "fileExplorer.size",
  date: "fileExplorer.modified",
};

for (const label in labelKeys) {
  if (L[labelKeys[label]]) {
    html.style.setProperty(`--t-${label}`, JSON.stringify(L[labelKeys[label]]));
  }
}

// A string may hold {name} for a child element marked data-p=name (a link inside a sentence), so
// the sentence is translated whole and the element moves to wherever the language puts it. A
// missing child (the parser hasn't reached it yet) is left out until translateInserted() sees it
// arrive.
function translateElement(el: Element) {
  translateText(el);
  translateAttributes(el);
}

/** the sentence in data-i, its {name} parts replaced by their data-p children */
function translateText(el: Element) {
  const translation = L[el.getAttribute("data-i") as string];
  if (!translation) {
    return;
  }
  const parts = translation
    .split(/\{(\w+)\}/)
    .map((part, i) => (i % 2 ? el.querySelector(`:scope>[data-p=${part}]`) : part))
    .filter(Boolean) as (string | Element)[];
  if (!hasParts(el.childNodes, parts)) {
    el.replaceChildren(...parts);
  }
}

/** whether the nodes already are those parts, so an unchanged element is left alone */
function hasParts(nodes: NodeListOf<ChildNode>, parts: (string | Element)[]) {
  return (
    parts.length === nodes.length &&
    parts.every((part, i) =>
      typeof part === "string" ? nodes[i].nodeValue === part : nodes[i] === part,
    )
  );
}

/** data-ia="attribute:key;...": each attribute set to its key's translation */
function translateAttributes(el: Element) {
  const attributePairs = el.getAttribute("data-ia");
  if (!attributePairs) {
    return;
  }
  for (const pair of attributePairs.split(";")) {
    const [attribute, key] = pair.split(":");
    if (L[key] && el.getAttribute(attribute) !== L[key]) {
      el.setAttribute(attribute, L[key]);
    }
  }
}

const translateTree = (root: ParentNode) =>
  root.querySelectorAll("[data-i],[data-ia]").forEach(translateElement);

const translateInserted = (node: Node) => {
  if (node.nodeType === 3) {
    const parent = node.parentElement;
    if (parent?.hasAttribute("data-i")) {
      translateElement(parent);
    }
    return;
  }
  if (node.nodeType !== 1) {
    return;
  }

  const element = node as Element;
  if (element.id === "path") {
    observer.disconnect();
  }
  if (element.hasAttribute("data-i") || element.hasAttribute("data-ia")) {
    translateElement(element);
  }
  if (element.hasAttribute("data-p") && element.parentElement) {
    translateElement(element.parentElement);
  }
  if (element.firstElementChild) {
    translateTree(element);
  }
};

const observer = new MutationObserver((records) => {
  for (const record of records) {
    if (record.type === "characterData") {
      translateInserted(record.target);
    } else {
      record.addedNodes.forEach(translateInserted);
    }
  }
});

const observe = () =>
  observer.observe(doc, { childList: true, subtree: true, characterData: true });

observe();
CD.observeTranslations = observe;
CD.translateTree = translateTree;

doc.addEventListener("DOMContentLoaded", () => {
  observer.disconnect();
  translateTree(doc);
});
