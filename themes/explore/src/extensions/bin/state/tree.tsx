// An object's fields as tree lines, built as plain vnodes rather than a component per line: a body
// can hold thousands of lines and is filled in idle time. Containers are registered as they are
// drawn so a click can build their children later.
import type { ComponentChildren } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { highlight } from "../../../lib/highlight";
import { breakAfter } from "../../../lib/markup";
import { type BinObject, isAsset, isHash } from "./data";

type Children = ComponentChildren;

const CHILDREN_PER_PAGE = 200; // children of one list/map rendered per "show more"
const AUTO_OPEN_LINES = 300; // lines a body may auto-expand before nested containers stay folded
/** with no query, a container of at most this many children is drawn open */
const AUTO_OPEN_CHILDREN = 40;
/** a list of at most this many numbers is drawn on one line */
const INLINE_NUMBERS = 8;
/** decimals a fraction is shown with */
const FRACTION_DIGITS = 4;

/** what the tree lines need */
export interface TreeOptions {
  /** the extension's strings */
  t: Translate;
  /** the raw URL of an asset path */
  rawOf: (path: string) => string;
  /** the filter's text, trimmed: its first match in each text is marked */
  query: () => string;
}

/** the first match of the query marked; mapPiece maps each piece of text (fold adds break chances) */
type Mark = (text: string, mapPiece?: (piece: string) => Children) => Children;

/** what every line is drawn with, and the containers drawn so far */
interface Drawing {
  t: Translate;
  rawOf: (path: string) => string;
  mark: Mark;
  /** each drawn container and its depth, by id (the data-m / data-n of its buttons and lines) */
  containers: [unknown, number][];
}

/** one build: the lines drawn so far, and the lowercased query whose matches open containers */
interface Build {
  drawing: Drawing;
  linesDrawn: number;
  query: string;
}

/** a field to draw: its key (or index) and value, at a depth */
interface Field<Value = unknown> {
  head: Children;
  value: Value;
  depth: number;
}

/** an object's tree lines, built on demand */
export type Tree = ReturnType<typeof createTree>;

/** builds objects' fields as tree lines, and the children of a container when it is clicked */
export function createTree({ t, rawOf, query }: TreeOptions) {
  const drawing: Drawing = {
    t,
    rawOf,
    mark: (text, mapPiece) => highlight(text, query(), mapPiece),
    containers: [],
  };
  return {
    /** forget the registered containers: the tree is about to be drawn again */
    reset: () => {
      drawing.containers = [];
    },
    /** an object's fields, the containers holding the query's matches opened */
    body: (object: BinObject | undefined) => {
      const id = drawing.containers.push([object, -1]) - 1;
      return children(id, 0, { drawing, linesDrawn: 0, query: query().toLowerCase() });
    },
    /** a folded container's children, its own nested containers left folded */
    open: (id: number) => children(id, 0, { drawing, linesDrawn: AUTO_OPEN_LINES, query: "" }),
    /** the next children of a container cut at "show more" */
    more: (id: number, from: number) =>
      children(id, from, { drawing, linesDrawn: 0, query: query().toLowerCase() }),
  };
}

/** a container's children from `from`, a page of them, then "show more" if any are left */
function children(id: number, from: number, build: Build): Children[] {
  const [container, depth] = build.drawing.containers[id];
  const isArray = Array.isArray(container);
  const entries = childEntries(container);
  const end = Math.min(entries.length, from + CHILDREN_PER_PAGE);

  const lines: Children[] = [];
  for (let i = from; i < end; i++) {
    const [key, child] = entries[i];
    const head = isArray ? (
      <span class="bin-line__index">{key}</span>
    ) : (
      keyNode(key as string, build.drawing)
    );
    lines.push(item({ head, value: child, depth: depth + 1 }, build));
  }

  if (end < entries.length) {
    lines.push(
      line(
        depth + 1,
        <button type="button" class="bin-line__more" data-m={id} data-s={end}>
          {build.drawing.t("more", { n: entries.length - end })}
        </button>,
      ),
    );
  }
  return lines;
}

/** a list's items by index, or an object's fields but its type */
function childEntries(container: unknown): [string | number, unknown][] {
  if (Array.isArray(container)) {
    return (container as unknown[]).map((child, i) => [i, child]);
  }
  return Object.entries(container as BinObject).filter(([key]) => key !== "__type");
}

/** a field's line: a list, an object, or a plain value */
function item(field: Field, build: Build): Children {
  build.linesDrawn++;
  const { head, value, depth } = field;
  if (Array.isArray(value)) {
    return listItem({ head, value, depth }, build);
  }
  if (value && typeof value === "object") {
    return objectItem({ head, value: value as BinObject, depth }, build);
  }
  return line(depth, [head, valueNode(value, build.drawing)]);
}

/** a few numbers on one line, any other list as a container */
function listItem({ head, value, depth }: Field<unknown[]>, build: Build): Children {
  if (isShortNumberList(value)) {
    return line(depth, [
      head,
      <span class="bin-line__value">
        [{value.map((entry, i) => [i ? ", " : null, valueNode(entry, build.drawing)])}]
      </span>,
    ]);
  }
  return containerNode(
    {
      head: [
        head,
        <span class="bin-line__type">{build.drawing.t("list", { n: value.length })}</span>,
      ],
      value,
      depth,
    },
    build,
  );
}

function isShortNumberList(value: unknown[]) {
  return (
    value.length > 0 &&
    value.length <= INLINE_NUMBERS &&
    value.every((entry) => typeof entry === "number")
  );
}

/** a typed value (its type and a base value) on one line, any other object as a container */
function objectItem({ head, value: object, depth }: Field<BinObject>, build: Build): Children {
  const { mark, t } = build.drawing;
  if (isTypedValue(object)) {
    return line(depth, [
      head,
      valueNode(object.baseValue, build.drawing),
      <span class="bin-line__type">{mark(object.__type)}</span>,
    ]);
  }
  const typeLabel = object.__type ? mark(object.__type) : t("map");
  return containerNode(
    { head: [head, <span class="bin-line__type">{typeLabel}</span>], value: object, depth },
    build,
  );
}

function isTypedValue(object: BinObject): object is BinObject & { __type: string } {
  return Boolean(object.__type) && Object.keys(object).length === 2 && "baseValue" in object;
}

/** a list or map: its line, and its children when it is drawn open */
function containerNode({ head, value, depth }: Field<object>, build: Build): Children {
  const count = size(value);
  if (!count) {
    return line(depth, head);
  }
  const id = build.drawing.containers.push([value, depth]) - 1;
  const open = opensAtOnce(value, count, build);
  build.linesDrawn++;
  return [
    <div
      class={open ? "bin-line bin-line--container is-open" : "bin-line bin-line--container"}
      style={`--d:${depth}`}
      data-n={id}
    >
      <Icon name="right" class="sm bin-line__chevron" />
      {head}
    </div>,
    open ? <div class="bin-group">{children(id, 0, build)}</div> : null,
  ];
}

/** a list's items, or a map's fields but its type */
function size(value: object) {
  if (Array.isArray(value)) {
    return value.length;
  }
  return Object.keys(value).length - ("__type" in value ? 1 : 0);
}

/** while the body is short a container is drawn open: one holding the query's match, or with no
 *  query a small one */
function opensAtOnce(value: object, count: number, { linesDrawn, query }: Build) {
  if (linesDrawn >= AUTO_OPEN_LINES) {
    return false;
  }
  if (query) {
    return JSON.stringify(value).toLowerCase().includes(query);
  }
  return count <= AUTO_OPEN_CHILDREN;
}

function line(depth: number, content: Children) {
  return (
    <div class="bin-line" style={`--d:${depth}`}>
      {content}
    </div>
  );
}

function keyNode(key: string, { t, mark }: Drawing) {
  if (isHash(key)) {
    return (
      <span class="bin-line__key bin-line__key--hash" title={t("hash")}>
        {mark(key)}
      </span>
    );
  }
  return <span class="bin-line__key">{mark(key)}</span>;
}

/** a plain value: an asset path links to the picture, strings in quotes, fractions rounded */
function valueNode(value: unknown, drawing: Drawing): Children {
  if (isAsset(value)) {
    return assetLink(value, drawing);
  }
  if (typeof value === "string") {
    return <span class="bin-line__value json-string">{quoted(value, drawing.mark)}</span>;
  }
  if (typeof value === "number") {
    return <span class="bin-line__value json-number">{shortNumber(value)}</span>;
  }
  const isLiteral = typeof value === "boolean";
  return (
    <span class={isLiteral ? "bin-line__value json-literal" : "bin-line__value"}>
      {String(value)}
    </span>
  );
}

function assetLink(path: string, { t, rawOf, mark }: Drawing) {
  const url = rawOf(path);
  return (
    <a
      class="bin-line__value bin-line__value--asset"
      href={url}
      target="_blank"
      rel="noopener"
      title={t("opens", { p: url })}
    >
      {quoted(path, mark)}
    </a>
  );
}

function shortNumber(value: number) {
  return Number.isInteger(value) ? value : +value.toFixed(FRACTION_DIGITS);
}

// a string in quotes, the quotes joined to its first and last text as in the markup this
// replaced: WebKit shapes each text node apart, so a quote in a node of its own kerns differently
function quoted(text: string, mark: Mark) {
  const pieces = [mark(text, fold)].flat(2);
  if (typeof pieces[0] === "string") {
    pieces[0] = `"${pieces[0]}`;
  } else {
    pieces.unshift('"');
  }
  const last = pieces.length - 1;
  if (typeof pieces[last] === "string") {
    pieces[last] = `${pieces[last]}"`;
  } else {
    pieces.push('"');
  }
  return pieces;
}

// a break chance after each "/" and "_" of a string's text (inside the <mark> too), so a narrow
// row folds a path between folders rather than inside a name
function fold(text: string) {
  return breakAfter(text, /[/_]/g);
}
