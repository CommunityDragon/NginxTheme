// Reads the tree an added extension sent for one of its places. Only what the kit has comes
// through: known nodes with known fields of the right type, everything as plain text, links and
// pictures only to our own hosts. A node that is wrong is left out and said so in the developer's
// log. Pure: no DOM.
import { linkAddress, pictureSource } from "./addresses.ts";
import { type KitNode, type KitType, LIMITS } from "./protocol.ts";

/** what a field reads as when it is wrong */
const WRONG = Symbol("wrong");

/** what a field needs to know besides its value */
interface Context {
  /** the page's address: links are read from there */
  pageUrl: string;
}

type Read = (value: unknown, context: Context) => unknown;

interface Field {
  read: Read;
  isOptional?: boolean;
}

/** a tree that was read, and what was wrong with it */
export interface CheckedTree {
  tree: KitNode[];
  problems: string[];
}

const text =
  (most: number): Read =>
  (value) =>
    typeof value === "string" && value.length <= most ? value : WRONG;

const oneOf =
  (...allowed: string[]): Read =>
  (value) =>
    allowed.includes(value as string) ? value : WRONG;

const yesNo: Read = (value) => (typeof value === "boolean" ? value : WRONG);

const between =
  (least: number, most: number): Read =>
  (value) =>
    typeof value === "number" && value >= least && value <= most ? value : WRONG;

const handler: Read = (value) => (Number.isSafeInteger(value) ? value : WRONG);

const link: Read = (value, { pageUrl }) =>
  (typeof value === "string" && linkAddress(value, pageUrl)) || WRONG;

const picture: Read = (value, { pageUrl }) =>
  (typeof value === "string" && pictureSource(value, pageUrl)) || WRONG;

const color: Read = (value) =>
  typeof value === "string" && /^#[\da-f]{6}$/i.test(value) ? value : WRONG;

const ending: Read = (value) =>
  typeof value === "string" && /^\.[a-z\d]{1,8}$/i.test(value) ? value : WRONG;

/** a list whose every item reads well */
const listOf =
  (read: Read, most: number): Read =>
  (value, context) => {
    if (!Array.isArray(value) || value.length > most) {
      return WRONG;
    }
    const items = value.map((item) => read(item, context));
    return items.includes(WRONG) ? WRONG : items;
  };

/** an object with these fields and no other */
const object =
  (fields: Record<string, Field>): Read =>
  (value, context) => {
    const { result, wrongField } = readFields(value, fields, context);
    return wrongField === undefined ? result : WRONG;
  };

const must = (read: Read): Field => ({ read });
const may = (read: Read): Field => ({ read, isOptional: true });

const label = must(text(200));

const icon = oneOf(
  ..."bin book braces check copy cube down download ext folder gear globe grid hash heart image info json layers link list menu moon note palette play plus refresh right search star sun trash upload voice x".split(
    " ",
  ),
);

const tone = may(oneOf("normal", "muted", "good", "warn", "bad"));
const choices = must(listOf(object({ value: must(text(200)), text: must(text(200)) }), 200));

/** each node's own fields; `key` and `children` are read for every node (readNode) */
const NODES: Record<KitType, Record<string, Field>> = {
  text: { text: must(text(4000)), tone, small: may(yesNo) },
  heading: { text: must(text(200)) },
  link: { text: must(text(400)), href: must(link), icon: may(icon) },
  button: {
    text: may(text(80)),
    icon: may(icon),
    label: may(text(200)),
    primary: may(yesNo),
    disabled: may(yesNo),
    busy: may(yesNo),
    onClick: must(handler),
  },
  icon: { icon: must(icon), label: may(text(200)) },
  badge: { text: must(text(60)), tone },
  list: {
    items: must(
      listOf(
        object({
          key: may(text(500)),
          text: must(text(400)),
          detail: may(text(2000)),
          icon: may(icon),
          image: may(picture),
          href: may(link),
          onClick: may(handler),
        }),
        1000,
      ),
    ),
    empty: may(text(400)),
  },
  facts: {
    rows: must(listOf(object({ label, value: must(text(1000)) }), 100)),
  },
  image: {
    src: must(picture),
    alt: must(text(400)),
    width: may(between(1, 20_000)),
    height: may(between(1, 20_000)),
  },
  swatches: {
    colors: must(listOf(object({ color: must(color), label: may(text(200)) }), 64)),
    onPick: may(handler),
  },
  progress: { label, value: may(between(0, 1)) },
  input: {
    label,
    value: must(text(100_000)),
    kind: may(oneOf("text", "number", "search")),
    placeholder: may(text(200)),
    rows: may(between(1, 40)),
    onInput: may(handler),
    onChange: may(handler),
  },
  select: { label, value: must(text(200)), options: choices, onChange: must(handler) },
  toggle: { label, value: must(yesNo), onChange: must(handler) },
  tabs: { label, value: must(text(200)), options: choices, onChange: must(handler) },
  divider: {},
  code: { text: must(text(400_000)) },
  canvas: {
    name: must(text(80)),
    width: must(between(1, 16_384)),
    height: must(between(1, 16_384)),
    alt: must(text(400)),
  },
  file: {
    text: must(text(80)),
    accept: must(listOf(ending, 20)),
    icon: may(icon),
    onPick: must(handler),
  },
  row: { between: may(yesNo) },
  stack: {},
};

/** in the places that are a row of buttons, only these */
const IN_A_ROW: KitType[] = ["button", "link"];
/** ...and at most this many */
const MOST_IN_A_ROW = 3;

/** reads an extension's tree: one node, a list of them, or nothing. `isRowOfButtons` for the
 *  places that only take a few buttons */
export function checkTree(value: unknown, pageUrl: string, isRowOfButtons = false): CheckedTree {
  const problems: string[] = [];
  let nodeCount = 0;

  function readNode(raw: unknown, depth: number): KitNode | null {
    nodeCount += 1;
    if (nodeCount > LIMITS.nodes || depth > LIMITS.depth) {
      problems.push(nodeCount > LIMITS.nodes ? "too many nodes" : "nested too deep");
      return null;
    }
    const { type, key, children } = (raw ?? {}) as Record<string, unknown>;
    const isKnown = typeof type === "string" && Object.hasOwn(NODES, type);
    if (!isKnown || (isRowOfButtons && !IN_A_ROW.includes(type as KitType))) {
      problems.push(`no node ${JSON.stringify(type)?.slice(0, 40)} here`);
      return null;
    }

    const { result, wrongField } = readFields(raw, NODES[type as KitType], { pageUrl });
    if (wrongField !== undefined) {
      problems.push(`${type}: ${wrongField} is missing or not what it must be`);
      return null;
    }
    const node: Record<string, unknown> = { ...result, type };
    if (typeof key === "string" && key.length <= 500) {
      node.key = key;
    }
    if (type === "row" || type === "stack") {
      node.children = readNodes(children, depth + 1);
    }
    return node as unknown as KitNode;
  }

  function readNodes(raw: unknown, depth: number): KitNode[] {
    const nodes: KitNode[] = [];
    for (const each of Array.isArray(raw) ? raw : [raw]) {
      const node = each ? readNode(each, depth) : null;
      if (node) {
        nodes.push(node);
      }
      if (nodeCount > LIMITS.nodes) {
        break;
      }
    }
    return nodes;
  }

  const tree = readNodes(value, 0);
  if (isRowOfButtons && tree.length > MOST_IN_A_ROW) {
    problems.push(`at most ${MOST_IN_A_ROW} buttons here`);
    tree.length = MOST_IN_A_ROW;
  }
  return { tree, problems };
}

/** reads an object's known fields; the first wrong one stops it */
function readFields(value: unknown, fields: Record<string, Field>, context: Context) {
  const result: Record<string, unknown> = {};
  const source = (value ?? {}) as Record<string, unknown>;
  for (const [name, { read, isOptional }] of Object.entries(fields)) {
    const isMissing = source[name] === undefined || source[name] === null;
    if (isMissing && isOptional) {
      continue;
    }
    const checked = read(source[name], context);
    if (checked === WRONG) {
      return { result, wrongField: name };
    }
    result[name] = checked;
  }
  return { result, wrongField: undefined };
}
