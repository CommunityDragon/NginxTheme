// The page sources both themes share a convention for: one folder, src/pages/, holding
//   _layout.html   the frame every page shares
//   _listing.html  the folder listing nginx's fancyindex is wrapped in
//   index.html     the site's root
//   <name>.html    a page of its own (a-z, 0-9, -)
//   _<code>.html   the page nginx sends for an HTTP status (_404.html, _500.html: STATUS_PAGES)
// and src/parts/ for the markup a page or the layout includes. Everything here is plain text work on
// those files; each theme's build decides what to do with the result (minify, inline, cut).
//
// Template syntax:
//   <!-- include: ../parts/x.html -->  alone on its line: the file, relative to the one including it,
//                                      with every line indented like the comment
//   <slot></slot>                      in the layout: where a page's body goes
//   <slot name="x"></slot>             in the layout: where a page's <template slot="x"> goes
//   <head>…</head>                     in a page: merged into the layout's head (see mergeHead)
//   <!-- listing -->                   in _listing.html, right before </h1>: fancyindex writes the
//                                      path, the </h1> and the table there
//   %global%…%/global%, %cn%…%/cn%     only in that edition of the page (see editions.ts)
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { CN, type Edition, onlyEdition } from "./editions.ts";

export const LAYOUT = "_layout.html";
export const LISTING_PAGE = "_listing.html";
/** where fancyindex continues the header; the </h1> is fancyindex's own */
export const LISTING = "<!-- listing --></h1>";

export type Page =
  | { kind: "listing"; file: string }
  | { kind: "index"; file: string; out: string }
  | { kind: "page"; file: string; name: string; out: string }
  | { kind: "status"; file: string; code: number; out: string };

/** Every page in `dir`, sorted by file name. `reserved` are the first path segments the site
 *  already uses (a game's root, /json/), which a page of its own would shadow. */
export function listPages(dir: string, reserved: Iterable<string> = []): Page[] {
  const taken = new Set(reserved);
  const files = readdirSync(dir).sort();
  if (!files.includes(LAYOUT)) {
    throw new Error(`${dir}: no ${LAYOUT}`);
  }
  const pages: Page[] = [];
  for (const file of files) {
    if (file === LAYOUT) {
      continue;
    }
    const path = join(dir, file);
    const status = /^_([45]\d\d)\.html$/.exec(file);
    const named = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.html$/.exec(file);
    if (file === LISTING_PAGE) {
      pages.push({ kind: "listing", file: path });
    } else if (file === "index.html") {
      pages.push({ kind: "index", file: path, out: "pages/index.html" });
    } else if (status) {
      pages.push({ kind: "status", file: path, code: +status[1], out: `${status[1]}.html` });
    } else if (named) {
      if (taken.has(named[1])) {
        throw new Error(`${path}: /${named[1]}/ is already the site's`);
      }
      pages.push({ kind: "page", file: path, name: named[1], out: `pages/${named[1]}.html` });
    } else {
      throw new Error(
        `${path}: not a page (${LAYOUT}, ${LISTING_PAGE}, index.html, <name>.html or _<code>.html)`,
      );
    }
  }
  return pages;
}

const INCLUDE = /^([ \t]*)<!-- include: (\S+) -->[ \t]*$/gm;

/** `text` with every non-empty line indented by `indent`. */
const indented = (text: string, indent: string) =>
  text
    .split("\n")
    .map((line) => (line ? indent + line : line))
    .join("\n");

/** `html` (read from `file`) with its includes replaced by the files they name, theirs first.
 *  `files` collects every file read, for a watcher. */
export function expandIncludes(html: string, file: string, files = new Set<string>()): string {
  const stack = [resolve(file)];
  const expand = (text: string, from: string): string => {
    const out = text.replace(INCLUDE, (_m, indent: string, path: string) => {
      const target = resolve(dirname(from), path);
      if (stack.includes(target)) {
        throw new Error(`${relative(".", from)}: ${path} includes itself`);
      }
      files.add(target);
      stack.push(target);
      const markup = expand(readFileSync(target, "utf8").replace(/\n$/, ""), target);
      stack.pop();
      return indented(markup, indent);
    });
    if (out.includes("<!-- include:")) {
      throw new Error(`${relative(".", from)}: an include comment has to be alone on its line`);
    }
    return out;
  };
  return expand(html, file);
}

/** The page in `file` (its text `html`, read from it by default) put into its folder's
 *  _layout.html, as `edition` has it. `files` collects every file read. */
export function renderPage(
  file: string,
  files = new Set<string>(),
  html = readFileSync(file, "utf8"),
  edition: Edition = "global",
): string {
  const layoutFile = join(dirname(file), LAYOUT);
  files.add(resolve(layoutFile));
  files.add(resolve(file));
  const layout = expandIncludes(readFileSync(layoutFile, "utf8"), layoutFile, files);
  const page = expandIncludes(html, file, files);
  return compose(onlyEdition(layout, edition), onlyEdition(page, edition), relative(".", file));
}

const SLOT = /<slot(?: name=("?)([\w-]+)\1)?><\/slot>/g;
const TEMPLATE = /<template slot=("?)([\w-]+)\1>([\s\S]*?)<\/template>/g;
const HEAD = /<head>([\s\S]*?)<\/head>/;

/** `layout` with `page` (a fragment, `where` names it in errors) in its slots. A page is an optional
 *  <head>, any <template slot="x"> blocks, and its body: everything else. */
export function compose(layout: string, page: string, where = "the page"): string {
  const fail = (message: string): never => {
    throw new Error(`${where}: ${message}`);
  };
  if (/<!doctype|<html[\s>]|<body[\s>]/i.test(page)) {
    fail("a page is a fragment; the doctype, <html> and <body> are the layout's");
  }

  const fills = new Map<string, string>();
  let body = page.replace(TEMPLATE, (_m, _q, name: string, inner: string) => {
    if (name === "head") {
      fail('<template slot="head">: write a <head> instead');
    }
    if (fills.has(name)) {
      fail(`two <template slot="${name}">`);
    }
    fills.set(name, inner.trim());
    return "";
  });
  let head = "";
  body = body.replace(HEAD, (_m, inner: string) => {
    head = inner;
    return "";
  });
  if (body.includes("<template")) {
    fail("a <template> without slot= or inside another");
  }
  fills.set("", body.trim());

  const slots = [...layout.matchAll(SLOT)].map((m) => m[2] ?? "");
  const twice = slots.find((s, i) => slots.indexOf(s) !== i);
  if (twice !== undefined) {
    fail(`${LAYOUT} has <slot${twice && ` name="${twice}"`}> twice`);
  }
  if (!slots.includes("")) {
    fail(`${LAYOUT} has no <slot></slot> for the page's body`);
  }
  for (const name of fills.keys()) {
    if (!slots.includes(name)) {
      fail(`${LAYOUT} has no <slot name="${name}">`);
    }
  }

  const [merged, rest] = mergeHead(layout, head, fail);
  let html = merged;
  if (rest && slots.includes("head")) {
    fills.set("head", rest);
  } else if (rest) {
    const end = html.indexOf("</head>");
    if (end < 0) {
      fail(`${LAYOUT} has no </head>`);
    }
    html = `${html.slice(0, end)}${rest}\n${html.slice(end)}`;
  }
  // A slot alone on its line gives its content its indentation, or goes with its line when empty.
  html = html.replace(
    new RegExp(`^([ \\t]*)${SLOT.source}[ \\t]*$\\n?`, "gm"),
    (_m, indent: string, _q, name = "") => {
      const content = fills.get(name) ?? "";
      return content ? `${indented(content, indent)}\n` : "";
    },
  );
  html = html.replace(SLOT, (_m, _q, name = "") => fills.get(name) ?? "");
  if (html.includes("<slot")) {
    fail(`${LAYOUT} has a <slot> this does not understand`);
  }
  return html;
}

/** An attribute's value in a start tag (quoted or not). */
const attr = (tag: string, name: string) =>
  new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>"']+))`)
    .exec(tag)
    ?.slice(1)
    .find((v) => v !== undefined);
/** what makes two <meta> the same one: name= or property= */
const metaKey = (tag: string) => attr(tag, "name") ?? attr(tag, "property");
const META = /<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/g;
const TITLE = /<title>[\s\S]*?<\/title>/;

/** The page's head in the layout's: its <title>, and each <meta> whose name= or property= the
 *  layout has, replace the layout's in place. Returns the layout and the rest of the head, which
 *  goes where the layout has <slot name="head"></slot>, or else before </head>. */
function mergeHead(
  layout: string,
  head: string,
  fail: (message: string) => never,
): [html: string, rest: string] {
  let html = layout;
  const rest = head
    .replace(TITLE, (title) => {
      if (html.split("<title>").length !== 2) {
        fail(`${LAYOUT} needs one <title> to replace`);
      }
      html = html.replace(TITLE, () => title);
      return "";
    })
    .replace(META, (tag) => {
      const key = metaKey(tag);
      if (!key) {
        return tag;
      }
      const same = [...html.matchAll(META)].filter(([t]) => metaKey(t) === key);
      if (same.length > 1) {
        fail(`${LAYOUT} has <meta ${key}> more than once`);
      }
      if (!same.length) {
        return tag;
      }
      html = html.replace(same[0][0], () => tag);
      return "";
    });
  const lines = rest.split("\n").filter((line) => line.trim());
  return [html, lines.join("\n")];
}

/** The status pages the vhosts send, by file, with the codes each answers: their error_page lines
 *  (README.md, "Status pages"). A page nginx never sends is a mistake, so a status page
 *  missing from here fails the build, as does one of these without its page. */
export const STATUS_PAGES: Readonly<Record<string, readonly number[]>> = {
  "404.html": [404],
  "500.html": [500, 502, 503, 504],
};

/** Throws unless `pages` has exactly the status pages of STATUS_PAGES. */
export function checkStatusPages(pages: Page[]): void {
  const have = new Set(pages.flatMap((p) => (p.kind === "status" ? [p.out] : [])));
  for (const p of pages) {
    if (p.kind === "status" && !STATUS_PAGES[p.out]) {
      throw new Error(
        `${relative(".", p.file)}: no vhost sends ${p.out}; add its error_page line to the ` +
          "vhosts and to STATUS_PAGES (shared/tooling/pages.ts) first",
      );
    }
  }
  for (const out of Object.keys(STATUS_PAGES)) {
    if (!have.has(out)) {
      throw new Error(`src/pages/_${out}: missing; the vhosts send ${out}`);
    }
  }
}

/** The file in dist/ that lists a theme's pages (PagesManifest). */
export const MANIFEST = "pages.json";

/** dist/pages.json: what a theme's build wrote for its pages, for the deploy (install-theme.sh)
 *  and for reading. */
export interface PagesManifest {
  /** every page file, the deploy checks each is in place and served */
  files: string[];
  /** the fancyindex header and footer */
  listing: { header: string; footer: string };
  /** the site's root, when the theme has one */
  index?: string;
  /** a page of its own, by name (its URL is /<name>/) */
  pages: Record<string, string>;
  /** the page nginx sends for each status code */
  status: Record<string, string>;
  /** the Chinese edition's fancyindex header and footer. Its other pages are the ones above, by the
   *  same names under cn/ */
  cn: { header: string; footer: string };
}

/** The manifest for `pages`, whose listing became `listing`. */
export function pagesManifest(pages: Page[], listing: PagesManifest["listing"]): PagesManifest {
  const cn = { header: CN.folder + listing.header, footer: CN.folder + listing.footer };
  const manifest: PagesManifest = {
    files: [listing.header, listing.footer, cn.header, cn.footer],
    listing,
    cn,
    pages: {},
    status: {},
  };
  for (const p of pages) {
    if (p.kind === "listing") {
      continue;
    }
    manifest.files.push(p.out, CN.folder + p.out);
    if (p.kind === "index") {
      manifest.index = p.out;
    } else if (p.kind === "page") {
      manifest.pages[p.name] = p.out;
    } else {
      for (const code of STATUS_PAGES[p.out] ?? [p.code]) {
        manifest.status[code] = p.out;
      }
    }
  }
  return manifest;
}

/** The listing page cut where fancyindex writes: [the header, up to its open <h1>; the footer,
 *  from after the </h1>]. Before any minifying, which drops the marker with the other comments. */
export function cutListing(html: string): [header: string, footer: string] {
  const parts = html.split(LISTING);
  if (parts.length !== 2) {
    throw new Error(`the listing needs ${LISTING} exactly once, not ${parts.length - 1} times`);
  }
  return [parts[0], parts[1]];
}
