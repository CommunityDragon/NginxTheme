// The links there are, as the service itself lists them (openapi.json on its address): a new one shows on this
// page without a change here.

/** what a link leads to */
export type LinkType = "picture" | "sound" | "model" | "data";

/** a part of a link that stands for one of many */
export interface LinkPart {
  /** "agent" */
  name: string;
  /** one that works */
  example: string;
  /** all that it can be, when the service says so */
  values: string[];
}

/** a link of a game, without the address of the service, the game and the version */
export interface Link {
  /** "agent/{agent}/ability-icon/{ability}", or "agents" for a list */
  pattern: string;
  /** the kind of things it is about: "agent"; "" for a link without a thing in it */
  kind: string;
  /** what comes after the thing: "ability-icon/{ability}" */
  rest: string;
  /** the service's English words for it */
  summary: string;
  /** the heading the service has it under: "Agents" */
  group: string;
  type: LinkType;
  /** the ending its files have: "png" */
  ending: string;
  parts: LinkPart[];
  /** Riot's names of the languages it can be had in, the one without asking first; none for a picture */
  languages: string[];
}

/** a parameter as OpenAPI writes it */
interface Parameter {
  name: string;
  in: "path" | "query";
  example?: string;
  schema: { enum?: string[]; examples?: string[]; default?: string };
}

/** what is read of openapi.json */
export interface Description {
  paths: Record<
    string,
    {
      get: {
        summary: string;
        tags?: string[];
        parameters?: Parameter[];
        responses: Record<string, { content?: Record<string, unknown> }>;
      };
    }
  >;
}

const VERSION_PARTS = ["patch", "version"];
/** links that stay for those who have them; the service gives new ones for the same files */
const OLD = "(Deprecated)";

/** where the ending is not the second half of what the service says: "image/jpeg" */
const ENDINGS: Record<string, string> = { jpeg: "jpg", "svg+xml": "svg", "gltf-binary": "glb" };

const TYPES: [prefix: string, type: LinkType][] = [
  ["image/", "picture"],
  ["audio/", "sound"],
  ["model/", "model"],
];

/** the links of a game; `prefix` is what stands in front of the version: "val/", "" for League */
export function linksOf({ paths }: Description, prefix: string): Link[] {
  const start = prefix === "" ? "/{patch}/" : `/${prefix}{version}/`;
  return Object.entries(paths).flatMap(([path, { get }]) =>
    path.startsWith(start) && !get.summary.endsWith(OLD)
      ? [linkOf(path.slice(start.length), get)]
      : [],
  );
}

const isPart = (one: Parameter) => one.in === "path" && !VERSION_PARTS.includes(one.name);

const toPart = ({ name, example = "", schema }: Parameter): LinkPart => ({
  name,
  example,
  values: schema.enum ?? schema.examples ?? [],
});

type Operation = Description["paths"][string]["get"];

function linkOf(pattern: string, { summary, tags, parameters = [], responses }: Operation): Link {
  const [before, after = ""] = pattern.split(/\/\{\w+\}\/?(.*)/s);
  const isOfThing = before !== pattern;
  const media = Object.keys(responses["200"]?.content ?? {})[0] ?? "";
  const [, format = ""] = media.split("/");
  const language = parameters.find((one) => one.in === "query" && one.name === "lang");
  return {
    pattern,
    kind: isOfThing ? before.split("/")[0] : "",
    rest: isOfThing ? after : pattern,
    summary,
    group: (tags?.[0] ?? "").replace(/^.*?: /, ""),
    type: TYPES.find(([start]) => media.startsWith(start))?.[1] ?? "data",
    ending: ENDINGS[format] ?? format,
    parts: parameters.filter(isPart).map(toPart),
    languages: language?.schema.enum ?? [],
  };
}

/** all that a kind of links takes for its things, when the service says it: "baron", "dragon" */
export const thingsInLinks = (links: Link[], kind: string) =>
  links
    .filter((link) => link.kind === kind)
    .map(({ parts: [thing] }) => thing.values)
    .find((values) => values.length > 0) ?? [];

/** the list of all things of a kind for programs: "agents" for "agent" */
export function listLinkOf(links: Link[], kind: string, path?: string): Link | undefined {
  const names = [path, `${kind}s`, kind.replace(/y$/, "ies"), kind];
  return links.find(
    ({ kind: of, pattern, type }) => of === "" && type === "data" && names.includes(pattern),
  );
}
