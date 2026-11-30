// An object's fields as tree lines, built as plain vnodes rather than a component per line: a body
// can hold thousands of lines and is filled in idle time. Containers are registered as they are
// drawn so a click can build their children later.
import type { ComponentChildren } from "preact";
import { Icon } from "../../../components/icon";
import type { Translate } from "../../../lib/dict";
import { highlight } from "../../../lib/highlight";
import { breakAfter } from "../../../lib/markup";
import { type BinObject, isAsset, isHash } from "./data";

type N = ComponentChildren;

const KIDS = 200; // children of one list/map rendered per "show more"
const AUTO = 300; // lines a body may auto-expand before nested containers stay folded

/** one build: the lines drawn so far, and the lowercased query whose matches open containers */
type Build = { n: number; q: string };

export interface TreeOptions {
  t: Translate;
  /** the raw URL of an asset path */
  rawOf: (path: string) => string;
  /** the filter's text, trimmed: its first match in each text is marked */
  query: () => string;
}

export type Tree = ReturnType<typeof createTree>;

export function createTree({ t, rawOf, query }: TreeOptions) {
  // the first match of the query marked; `f` maps each piece of text (fold adds break chances)
  const hl = (s: string, f?: (x: string) => N) => highlight(s, query(), f);
  // a break chance after each "/" and "_" of a string's text (inside the <mark> too), so a narrow
  // row folds a path between folders rather than inside a name
  const fold = (s: string) => breakAfter(s, /[/_]/g);
  // a string in quotes, the quotes joined to its first and last text as in the markup this replaced:
  // WebKit shapes each text node apart, so a quote in a node of its own kerns differently
  const quoted = (v: string) => {
    const a = [hl(v, fold)].flat(2);
    if (typeof a[0] === "string") a[0] = `"${a[0]}`;
    else a.unshift('"');
    const n = a.length - 1;
    if (typeof a[n] === "string") a[n] = `${a[n]}"`;
    else a.push('"');
    return a;
  };
  const val = (v: unknown): N => {
    if (isAsset(v)) {
      const r = rawOf(v);
      return (
        <a
          class="bin-line__value bin-line__value--asset"
          href={r}
          target="_blank"
          rel="noopener"
          title={t("opens", { p: r })}
        >
          {quoted(v)}
        </a>
      );
    }
    if (typeof v === "string") return <span class="bin-line__value s">{quoted(v)}</span>;
    if (typeof v === "number")
      return <span class="bin-line__value n">{Number.isInteger(v) ? v : +v.toFixed(4)}</span>;
    return (
      <span class={typeof v === "boolean" ? "bin-line__value b" : "bin-line__value"}>
        {String(v)}
      </span>
    );
  };
  const key = (k: string) =>
    isHash(k) ? (
      <span class="bin-line__key bin-line__key--hash" title={t("hash")}>
        {hl(k)}
      </span>
    ) : (
      <span class="bin-line__key">{hl(k)}</span>
    );
  const line = (dp: number, h: N) => (
    <div class="bin-line" style={`--d:${dp}`}>
      {h}
    </div>
  );

  let reg: [unknown, number][] = [];
  const has = (v: unknown, q: string) => JSON.stringify(v).toLowerCase().includes(q);
  const size = (v: object) =>
    Array.isArray(v) ? v.length : Object.keys(v).length - ("__type" in v ? 1 : 0);

  const kids = (id: number, from: number, c: Build): N[] => {
    const [v, dp] = reg[id];
    const arr = Array.isArray(v);
    const ents: [string | number, unknown][] = arr
      ? (v as unknown[]).map((x, i) => [i, x])
      : Object.entries(v as BinObject).filter(([k]) => k !== "__type");
    const end = Math.min(ents.length, from + KIDS);
    const h: N[] = [];
    for (let i = from; i < end; i++) {
      const [k, x] = ents[i];
      h.push(item(arr ? <span class="bin-line__index">{k}</span> : key(k as string), x, dp + 1, c));
    }
    if (end < ents.length)
      h.push(
        line(
          dp + 1,
          <button type="button" class="bin-line__more" data-m={id} data-s={end}>
            {t("more", { n: ents.length - end })}
          </button>,
        ),
      );
    return h;
  };
  const cont = (head: N, v: object, dp: number, c: Build): N => {
    const n = size(v);
    if (!n) return line(dp, head);
    const id = reg.push([v, dp]) - 1;
    const open = c.n < AUTO && (c.q ? has(v, c.q) : n <= 40);
    c.n++;
    return [
      <div
        class={open ? "bin-line bin-line--container is-open" : "bin-line bin-line--container"}
        style={`--d:${dp}`}
        data-n={id}
      >
        <Icon name="right" class="sm bin-line__chevron" />
        {head}
      </div>,
      open ? <div class="bin-group">{kids(id, 0, c)}</div> : null,
    ];
  };
  const item = (head: N, x: unknown, dp: number, c: Build): N => {
    c.n++;
    if (Array.isArray(x)) {
      if (x.length && x.length <= 8 && x.every((n) => typeof n === "number"))
        return line(dp, [
          head,
          <span class="bin-line__value">[{x.map((n, i) => [i ? ", " : null, val(n)])}]</span>,
        ]);
      return cont(
        [head, <span class="bin-line__type">{t("list", { n: x.length })}</span>],
        x,
        dp,
        c,
      );
    }
    if (x && typeof x === "object") {
      const o = x as BinObject;
      const ks = Object.keys(o);
      if (o.__type && ks.length === 2 && "baseValue" in o)
        return line(dp, [
          head,
          val(o.baseValue),
          <span class="bin-line__type">{hl(o.__type)}</span>,
        ]);
      const ty = o.__type ? hl(o.__type) : t("map");
      return cont([head, <span class="bin-line__type">{ty}</span>], o, dp, c);
    }
    return line(dp, [head, val(x)]);
  };

  return {
    /** forget the registered containers: the tree is about to be drawn again */
    reset: () => {
      reg = [];
    },
    /** an object's fields, the containers holding the query's matches opened */
    body: (object: BinObject | undefined) => {
      const id = reg.push([object, -1]) - 1;
      return kids(id, 0, { n: 0, q: query().toLowerCase() });
    },
    /** a folded container's children, its own nested containers left folded */
    open: (id: number) => kids(id, 0, { n: AUTO, q: "" }),
    /** the next children of a container cut at "show more" */
    more: (id: number, from: number) => kids(id, from, { n: 0, q: query().toLowerCase() }),
  };
}
