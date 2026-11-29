// The import rules of src/ (ARCHITECTURE.md, "Layers") that tsc and Biome can't express: what each
// folder may import, and where an index.ts may be. `npm run lint` runs it; it prints every import
// that breaks one and exits 1.
//
//   node tooling/imports.ts
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("../src/", import.meta.url));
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
  pkg: boolean;
  /** import type / export type: gone after compiling */
  type: boolean;
}

/** a rule: undefined when the edge is fine, otherwise why not */
type Rule = (e: Edge, from: string[], to: string[]) => string | undefined;

const RULES: Rule[] = [
  // extensions/<id>/... may use its own folder and the shared layers, never another extension
  (_, [layer, id], [toLayer, toId]) =>
    layer === "extensions" && toLayer === "extensions" && toId !== id
      ? "an extension never imports another extension"
      : undefined,
  (_, [layer], [toLayer]) =>
    layer === "components" && toLayer === "extensions"
      ? "a shared component never imports an extension"
      : undefined,
  (_, [layer], [toLayer]) =>
    layer === "core" && (toLayer === "extensions" || toLayer === "components")
      ? "core never imports extensions or components"
      : undefined,
  // core imports lib, so a value import from core would be a cycle
  (e, [layer], [toLayer]) =>
    layer === "lib" && !e.type && !e.pkg && toLayer !== "lib"
      ? "lib imports only lib and packages (and `import type` from anywhere)"
      : undefined,
  (e, [layer], [toLayer]) =>
    layer === "workers" && !e.type && !e.pkg && toLayer !== "workers" && toLayer !== "lib"
      ? "a worker imports only workers and lib (and `import type` from anywhere)"
      : undefined,
];

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.tsx?$/.test(name) && !name.endsWith(".d.ts")) yield path;
  }
}

function edges(file: string): Edge[] {
  const code = readFileSync(file, "utf8");
  const from = relative(SRC, file);
  const out: Edge[] = [];
  for (const m of code.matchAll(IMPORT)) {
    const spec = (m[3] ?? m[4] ?? m[5]).replace(/\?.*$/, "");
    const line = code.slice(0, m.index).split("\n").length;
    // ./x and ../x resolve against the file; the rest (preact, virtual:...) are packages
    const pkg = !spec.startsWith(".");
    const to = pkg
      ? spec
      : relative(SRC, resolve(dirname(file), spec)).replace(/\.(tsx?|css)$/, "");
    out.push({ from, line, to, pkg, type: !!m[2] });
  }
  return out;
}

/** an index.ts(x) is an extension's entry or a component folder's exports, nothing else */
function indexProblem(file: string): string | undefined {
  if (!/^index\.tsx?$/.test(basename(file))) return;
  const parts = relative(SRC, file).split(sep);
  if (parts[0] === "extensions" && parts.length === 3) return;
  if (existsSync(join(dirname(file), "component.tsx"))) return;
  return "an index.ts is an extension's entry or a component folder's; no namespace re-exports";
}

const problems: string[] = [];
for (const file of files(SRC)) {
  const index = indexProblem(file);
  if (index) problems.push(`src/${relative(SRC, file)}: ${index}`);
  for (const e of edges(file)) {
    // outside src/ (the repository's shared/): not ours to layer
    if (!e.pkg && e.to.startsWith("..")) continue;
    const from = e.from.split(sep);
    const to = e.pkg ? [] : e.to.split(sep);
    for (const rule of RULES) {
      const why = rule(e, from, to);
      if (why) problems.push(`src/${e.from}:${e.line}: ${e.to}: ${why}`);
    }
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} import rule(s) broken (tooling/imports.ts)`);
  process.exit(1);
}
console.log("imports: every import follows the layer rules");
