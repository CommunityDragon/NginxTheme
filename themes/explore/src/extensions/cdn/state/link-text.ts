// A link as text, with its parts, and the lines of HTML, Markdown and JavaScript that use it.
import type { Link, LinkType } from "./service-links.ts";
import type { Values } from "./thing-links.ts";

/** where a link starts: "https://cdn.communitydragon.org/val/latest" */
export interface LinkStart {
  host: string;
  /** "val/", "" for League */
  prefix: string;
  /** "latest", "pbe" or a number */
  version: string;
}

/** a piece of a link; one with a `part` is what changes from link to link */
export interface Piece {
  text: string;
  /** "version", "agent", "ability" */
  part?: string;
}

/** the pieces between the slashes; a part without a value stays as {agent} */
export function piecesOf(
  { prefix, version }: LinkStart,
  { pattern }: Link,
  values: Values,
): Piece[] {
  const game: Piece[] = prefix ? [{ text: prefix.slice(0, -1) }] : [];
  const path = pattern.split("/").map((text): Piece => {
    const [, part] = /^\{(\w+)\}$/.exec(text) ?? [];
    return part ? { text: values[part] ?? text, part } : { text };
  });
  return [...game, { text: version, part: "version" }, ...path];
}

const query = (language: string) => (language ? `?lang=${language}` : "");

export const urlOf = (start: LinkStart, link: Link, values: Values, language = "") =>
  `${start.host}/${piecesOf(start, link, values)
    .map(({ text }) => text)
    .join("/")}${query(language)}`;

/** what a program needs to go through all things of a kind */
export interface ProgramList {
  /** the address of the list; "" when the service has none */
  url: string;
  /** the field of the answer that has the things, "" when the answer is the list */
  field: string;
  /** their ids are the names of an object's fields */
  isObject: boolean;
  /** the field with the id */
  id: string;
  /** the words, for what has no list */
  words: string[];
}

/** what the lines are about */
export interface SnippetFacts {
  url: string;
  /** the same link with `${id}` in the place of the thing */
  urlForAll: string;
  type: LinkType;
  /** what stands in a place without the picture */
  name: string;
  list: ProgramList;
}

export interface Snippet {
  id: "html" | "markdown" | "javascript";
  title: string;
  text: string;
}

const quoted = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

const TAGS: Partial<Record<LinkType, (facts: SnippetFacts) => string>> = {
  picture: ({ url, name }) => `<img src="${url}" alt="${quoted(name)}">`,
  sound: ({ url }) => `<audio src="${url}" controls></audio>`,
};

/** the line that goes through all of them */
function loopOf({ url, field, isObject, id, words }: ProgramList) {
  if (url === "") {
    return [`for (const id of ${JSON.stringify(words)}) {`];
  }
  const answer = `await fetch("${url}").then((answer) => answer.json())`;
  if (field === "") {
    return [`const all = ${answer};`, `for (const { ${idAs(id)} } of all) {`];
  }
  const all = isObject ? `Object.keys(${field})` : field;
  return [
    `const { ${field} } = ${answer};`,
    `for (const ${isObject ? "id" : `{ ${idAs(id)} }`} of ${all}) {`,
  ];
}

const idAs = (id: string) => (id === "id" ? "id" : `${id}: id`);

function programOf(facts: SnippetFacts) {
  const { url, urlForAll, type, list } = facts;
  if (list.url === "" && list.words.length === 0) {
    return type === "data"
      ? `const data = await fetch("${url}").then((answer) => answer.json());`
      : `const link = (id) => \`${urlForAll}\`;`;
  }
  return [...loopOf(list), `  console.log(\`${urlForAll}\`);`, "}"].join("\n");
}

/** the lines that make sense for what the link leads to */
export function snippetsOf(facts: SnippetFacts): Snippet[] {
  const { url, type, name } = facts;
  const tag = TAGS[type]?.(facts);
  const markdown = type === "picture" ? `![${name}](${url})` : `[${name}](${url})`;
  return [
    ...(tag ? [{ id: "html" as const, title: "HTML", text: tag }] : []),
    { id: "markdown", title: "Markdown", text: markdown },
    { id: "javascript", title: "JavaScript", text: programOf(facts) },
  ];
}
