// The import rules of src/ (ARCHITECTURE.md, "Layers") that tsc and Biome can't express: what each
// folder may import, and where an index.ts may be. `npm run lint` runs it; it prints every import
// that breaks one and exits 1.
//
//   node tooling/imports.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE_DIR = fileURLToPath(new URL("../src/", import.meta.url));
/** an import, export ... from, import() or new URL(..., import.meta.url) and its specifier */
const IMPORT =
  /(?:^|[\s;])(import|export)\s+(type\s+)?(?:[\w*{}\s,$]+?\s+from\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|new URL\(\s*["']([^"']+)["']\s*,\s*import\.meta\.url/g;

interface Edge {
  /** the importing file, relative to src/ */
  from: string;
  line: number;
  /** what it names: a file relative to src/ (no extension), or a package or virtual module */
  to: string;
  /** a package (preact, @preact/signals) or a virtual module, not a file */
  isPackage: boolean;
  /** import type / export type: gone after compiling */
  isTypeOnly: boolean;
}

/** a rule: undefined when the edge is fine, otherwise why not */
type Rule = (edge: Edge, from: string[], to: string[]) => string | undefined;

/** what an extension's code may import besides its own folder and packages: the site's API
 *  (src/api/index.ts), the shared code and stylesheets, and its workers */
const EXTENSION_MAY_USE = ["api", "lib", "components", "styles", "workers"];

const RULES: Rule[] = [
  // extensions/<id>/... uses the API, the shared layers and its own folder: nothing of core, never
  // another extension, the same as one that is not in this repository
  (edge, [layer, id], [toLayer, toId]) =>
    layer === "extensions" &&
    !edge.isPackage &&
    !(toLayer === "extensions" && toId === id) &&
    !EXTENSION_MAY_USE.includes(toLayer)
      ? "an extension imports only src/api, lib, components, styles, workers and its own folder"
      : undefined,
  (edge, [layer], [toLayer]) =>
    layer === "components" && !edge.isPackage && !["api", "lib", "components"].includes(toLayer)
      ? "a shared component imports only src/api, lib and components"
      : undefined,
  // the page in a frame on somebody else's page has nothing of the site around it
  (edge, [layer], [toLayer, , toFile]) =>
    layer === "embed" &&
    !edge.isPackage &&
    !["embed", "lib"].includes(toLayer) &&
    !(toLayer === "extensions" && toFile === "embed") &&
    edge.to !== "core/route"
      ? "src/embed imports only lib, core/route, the extensions' embed.tsx and its own folder"
      : undefined,
  (_, [layer], [toLayer]) =>
    layer === "core" && (toLayer === "extensions" || toLayer === "components")
      ? "core never imports extensions (virtual:cd-extensions lists them) or components"
      : undefined,
  // src/api/index.ts re-exports core, so a value import of it from core would be a cycle
  (edge, [layer], [toLayer]) =>
    layer === "core" && toLayer === "api" && !edge.isTypeOnly
      ? "core imports only types from src/api (api/types.ts)"
      : undefined,
  (edge, [layer], [toLayer]) =>
    layer === "api" && !edge.isPackage && !["api", "core", "lib"].includes(toLayer)
      ? "src/api imports only core and lib"
      : undefined,
  // core imports lib, so a value import from core would be a cycle
  (edge, [layer], [toLayer]) =>
    layer === "lib" && !edge.isTypeOnly && !edge.isPackage && toLayer !== "lib"
      ? "lib imports only lib and packages (and `import type` from anywhere)"
      : undefined,
  (edge, [layer], [toLayer]) =>
    layer === "workers" &&
    !edge.isTypeOnly &&
    !edge.isPackage &&
    toLayer !== "workers" &&
    toLayer !== "lib"
      ? "a worker imports only workers and lib (and `import type` from anywhere)"
      : undefined,
];

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      yield* files(path);
    } else if (/\.tsx?$/.test(name) && !name.endsWith(".d.ts")) {
      yield path;
    }
  }
}

function edges(file: string): Edge[] {
  const code = readFileSync(file, "utf8");
  const from = relative(SOURCE_DIR, file);
  const out: Edge[] = [];
  for (const match of code.matchAll(IMPORT)) {
    const specifier = (match[3] ?? match[4] ?? match[5]).replace(/\?.*$/, "");
    const line = code.slice(0, match.index).split("\n").length;
    // ./x and ../x resolve against the file; the rest (preact, virtual:...) are packages
    const isPackage = !specifier.startsWith(".");
    const to = isPackage
      ? specifier
      : relative(SOURCE_DIR, resolve(dirname(file), specifier)).replace(/\.(tsx?|css)$/, "");
    out.push({ from, line, to, isPackage, isTypeOnly: !!match[2] });
  }
  return out;
}

/** an index.ts(x) is an extension's entry or the API's (src/api/index.ts), nothing else */
function indexProblem(file: string): string | undefined {
  if (!/^index\.tsx?$/.test(basename(file))) {
    return;
  }
  const parts = relative(SOURCE_DIR, file).split(sep);
  if ((parts[0] === "extensions" && parts.length === 3) || parts.join("/") === "api/index.ts") {
    return;
  }
  return "an index.ts is an extension's entry or src/api's; a component is <Name>.tsx";
}

const problems: string[] = [];
for (const file of files(SOURCE_DIR)) {
  const index = indexProblem(file);
  if (index) {
    problems.push(`src/${relative(SOURCE_DIR, file)}: ${index}`);
  }
  for (const edge of edges(file)) {
    // outside src/ (the repository's shared/): not ours to layer
    if (!edge.isPackage && edge.to.startsWith("..")) {
      continue;
    }
    const from = edge.from.split(sep);
    const to = edge.isPackage ? [] : edge.to.split(sep);
    for (const rule of RULES) {
      const why = rule(edge, from, to);
      if (why) {
        problems.push(`src/${edge.from}:${edge.line}: ${edge.to}: ${why}`);
      }
    }
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} import rule(s) broken (tooling/imports.ts)`);
  process.exit(1);
}
console.log("imports: every import follows the layer rules");
