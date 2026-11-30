// An object's fields as tree lines, built as plain vnodes rather than a component per line: a body
// can hold thousands of lines and is filled in idle time. Containers are registered as they are
// drawn so a click can build their children later.
import type { ComponentChildren } from "preact";
import { Icon } from "../../../components/icon";
import type { Translate } from "../../../lib/dict";
import { highlight } from "../../../lib/highlight";
import { breakAfter } from "../../../lib/markup";
import { type BinObject, isAsset, isHash } from "./data";

type Children = ComponentChildren;

const CHILDREN_PER_PAGE = 200; // children of one list/map rendered per "show more"
const AUTO_OPEN_LINES = 300; // lines a body may auto-expand before nested containers stay folded

/** one build: the lines drawn so far, and the lowercased query whose matches open containers */
type Build = { linesDrawn: number; query: string };

/** what the tree lines need */
export interface TreeOptions {
  /** the extension's strings */
  t: Translate;
  /** the raw URL of an asset path */
  rawOf: (path: string) => string;
  /** the filter's text, trimmed: its first match in each text is marked */
  query: () => string;
}

/** an object's tree lines, built on demand */
export type Tree = ReturnType<typeof createTree>;

/** builds objects' fields as tree lines, and the children of a container when it is clicked */
export function createTree({ t, rawOf, query }: TreeOptions) {
  // the first match of the query marked; mapPiece maps each piece of text (fold adds break
  // chances)
  const mark = (text: string, mapPiece?: (piece: string) => Children) =>
    highlight(text, query(), mapPiece);
  // a break chance after each "/" and "_" of a string's text (inside the <mark> too), so a narrow
  // row folds a path between folders rather than inside a name
  const fold = (text: string) => breakAfter(text, /[/_]/g);
  // a string in quotes, the quotes joined to its first and last text as in the markup this
  // replaced: WebKit shapes each text node apart, so a quote in a node of its own kerns differently
  const quoted = (text: string) => {
    const pieces = [mark(text, fold)].flat(2);
    if (typeof pieces[0] === "string") pieces[0] = `"${pieces[0]}`;
    else pieces.unshift('"');
    const last = pieces.length - 1;
    if (typeof pieces[last] === "string") pieces[last] = `${pieces[last]}"`;
    else pieces.push('"');
    return pieces;
  };
  const valueNode = (value: unknown): Children => {
    if (isAsset(value)) {
      const url = rawOf(value);
      return (
        <a
          class="bin-line__value bin-line__value--asset"
          href={url}
          target="_blank"
          rel="noopener"
          title={t("opens", { p: url })}
        >
          {quoted(value)}
        </a>
      );
    }
    if (typeof value === "string")
      return <span class="bin-line__value json-string">{quoted(value)}</span>;
    if (typeof value === "number")
      return (
        <span class="bin-line__value json-number">
          {Number.isInteger(value) ? value : +value.toFixed(4)}
        </span>
      );
    return (
      <span class={typeof value === "boolean" ? "bin-line__value json-literal" : "bin-line__value"}>
        {String(value)}
      </span>
    );
  };
  const keyNode = (key: string) =>
    isHash(key) ? (
      <span class="bin-line__key bin-line__key--hash" title={t("hash")}>
        {mark(key)}
      </span>
    ) : (
      <span class="bin-line__key">{mark(key)}</span>
    );
  const line = (depth: number, content: Children) => (
    <div class="bin-line" style={`--d:${depth}`}>
      {content}
    </div>
  );

  let containers: [unknown, number][] = [];
  const holds = (value: unknown, needle: string) =>
    JSON.stringify(value).toLowerCase().includes(needle);
  const size = (value: object) =>
    Array.isArray(value) ? value.length : Object.keys(value).length - ("__type" in value ? 1 : 0);

  const children = (id: number, from: number, build: Build): Children[] => {
    const [container, depth] = containers[id];
    const isArray = Array.isArray(container);
    const entries: [string | number, unknown][] = isArray
      ? (container as unknown[]).map((child, i) => [i, child])
      : Object.entries(container as BinObject).filter(([key]) => key !== "__type");
    const end = Math.min(entries.length, from + CHILDREN_PER_PAGE);
    const lines: Children[] = [];
    for (let i = from; i < end; i++) {
      const [key, child] = entries[i];
      lines.push(
        item(
          isArray ? <span class="bin-line__index">{key}</span> : keyNode(key as string),
          child,
          depth + 1,
          build,
        ),
      );
    }
    if (end < entries.length)
      lines.push(
        line(
          depth + 1,
          <button type="button" class="bin-line__more" data-m={id} data-s={end}>
            {t("more", { n: entries.length - end })}
          </button>,
        ),
      );
    return lines;
  };
  const containerNode = (head: Children, value: object, depth: number, build: Build): Children => {
    const count = size(value);
    if (!count) return line(depth, head);
    const id = containers.push([value, depth]) - 1;
    const open =
      build.linesDrawn < AUTO_OPEN_LINES && (build.query ? holds(value, build.query) : count <= 40);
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
  };
  const item = (head: Children, value: unknown, depth: number, build: Build): Children => {
    build.linesDrawn++;
    if (Array.isArray(value)) {
      if (value.length && value.length <= 8 && value.every((entry) => typeof entry === "number"))
        return line(depth, [
          head,
          <span class="bin-line__value">
            [{value.map((entry, i) => [i ? ", " : null, valueNode(entry)])}]
          </span>,
        ]);
      return containerNode(
        [head, <span class="bin-line__type">{t("list", { n: value.length })}</span>],
        value,
        depth,
        build,
      );
    }
    if (value && typeof value === "object") {
      const object = value as BinObject;
      const keys = Object.keys(object);
      if (object.__type && keys.length === 2 && "baseValue" in object)
        return line(depth, [
          head,
          valueNode(object.baseValue),
          <span class="bin-line__type">{mark(object.__type)}</span>,
        ]);
      const typeLabel = object.__type ? mark(object.__type) : t("map");
      return containerNode(
        [head, <span class="bin-line__type">{typeLabel}</span>],
        object,
        depth,
        build,
      );
    }
    return line(depth, [head, valueNode(value)]);
  };

  return {
    /** forget the registered containers: the tree is about to be drawn again */
    reset: () => {
      containers = [];
    },
    /** an object's fields, the containers holding the query's matches opened */
    body: (object: BinObject | undefined) => {
      const id = containers.push([object, -1]) - 1;
      return children(id, 0, { linesDrawn: 0, query: query().toLowerCase() });
    },
    /** a folded container's children, its own nested containers left folded */
    open: (id: number) => children(id, 0, { linesDrawn: AUTO_OPEN_LINES, query: "" }),
    /** the next children of a container cut at "show more" */
    more: (id: number, from: number) =>
      children(id, from, { linesDrawn: 0, query: query().toLowerCase() }),
  };
}
