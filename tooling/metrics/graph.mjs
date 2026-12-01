// How a newcomer gets around a theme's source: which files can be reached by Ctrl-click (import,
// import(), new Worker(new URL(...))) from the scripts the page HTML names, which files only
// re-export (barrels), which runtime imports form a cycle, and which small files have one importer.
//
//   node tooling/metrics/graph.mjs <raw|explore> [--list]
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const ts = createRequire(join(repo, "package.json"))("typescript");
const theme = process.argv[2];
const showLists = process.argv.includes("--list");
const themeDir = join(repo, "themes", theme);
const sourceDir = join(themeDir, "src");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return walk(path);
    }
    return [path];
  });
}

const sourceFiles = walk(sourceDir).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".d.ts"));
const short = (abs) => relative(sourceDir, abs);

const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];

function resolveSpecifier(specifier, fromFile) {
  const path = specifier.split("?")[0];
  let base;
  if (path.startsWith(".")) {
    base = resolve(dirname(fromFile), path);
  } else if (path.startsWith("/src/") || path.startsWith("src/")) {
    base = join(themeDir, path);
  } else if (path.startsWith("/shared/")) {
    base = join(repo, path);
  } else {
    return null;
  }
  for (const ending of EXTENSIONS) {
    const candidate = base + ending;
    if (existsSync(candidate) && statSync(candidate).isFile() && /\.tsx?$/.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

/** file -> { links: [{ to, runtime }], barrel } */
const files = new Map();

function parse(file) {
  if (files.has(file)) {
    return files.get(file);
  }
  const text = readFileSync(file, "utf8");
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const links = [];
  const entry = { links, barrel: false, lines: text.split("\n").length };
  files.set(file, entry);

  function link(specifier, runtime) {
    const to = resolveSpecifier(specifier, file);
    if (to) {
      links.push({ to, runtime });
    }
  }

  function visit(node) {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const typeOnly =
        clause?.isTypeOnly ||
        (clause &&
          !clause.name &&
          clause.namedBindings &&
          ts.isNamedImports(clause.namedBindings) &&
          clause.namedBindings.elements.length > 0 &&
          clause.namedBindings.elements.every((e) => e.isTypeOnly));
      link(node.moduleSpecifier.text, !typeOnly);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      link(node.moduleSpecifier.text, !node.isTypeOnly);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const [first] = node.arguments;
      if (first && ts.isStringLiteralLike(first)) {
        link(first.text, false);
      }
    } else if (
      ts.isNewExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "URL"
    ) {
      const [first] = node.arguments ?? [];
      if (first && ts.isStringLiteralLike(first)) {
        link(first.text, false);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);

  const statements = source.statements.filter(
    (s) =>
      !ts.isImportDeclaration(s) && !ts.isTypeAliasDeclaration(s) && !ts.isInterfaceDeclaration(s),
  );
  entry.barrel =
    statements.length > 0 &&
    statements.every((s) => ts.isExportDeclaration(s) && s.moduleSpecifier);
  return entry;
}

for (const file of sourceFiles) {
  parse(file);
}

// the scripts the page HTML names by path (raw: data-inline / src; explore after it names them)
const entries = [];
for (const html of walk(join(sourceDir, "pages")).filter((f) => f.endsWith(".html"))) {
  const text = readFileSync(html, "utf8");
  for (const match of text.matchAll(
    /<script[^>]*\b(?:data-inline|src)=["']?(\/?src\/[^"'\s>]+)/g,
  )) {
    const file = resolveSpecifier(match[1], html);
    if (file && !entries.includes(file)) {
      entries.push(file);
    }
  }
}

const reached = new Set();
const stack = [...entries];
while (stack.length > 0) {
  const file = stack.pop();
  if (reached.has(file)) {
    continue;
  }
  reached.add(file);
  for (const { to } of parse(file).links) {
    stack.push(to);
  }
}

// runtime import cycles (Tarjan), static runtime imports only
const order = new Map();
const low = new Map();
const onStack = new Set();
const tarjanStack = [];
const cycles = [];
let counter = 0;

function strongConnect(file) {
  order.set(file, counter);
  low.set(file, counter);
  counter += 1;
  tarjanStack.push(file);
  onStack.add(file);
  for (const { to, runtime } of files.get(file).links) {
    if (!runtime || !files.has(to)) {
      continue;
    }
    if (!order.has(to)) {
      strongConnect(to);
      low.set(file, Math.min(low.get(file), low.get(to)));
    } else if (onStack.has(to)) {
      low.set(file, Math.min(low.get(file), order.get(to)));
    }
  }
  if (low.get(file) === order.get(file)) {
    const component = [];
    let member;
    do {
      member = tarjanStack.pop();
      onStack.delete(member);
      component.push(short(member));
    } while (member !== file);
    if (component.length > 1) {
      cycles.push(component);
    }
  }
}
for (const file of files.keys()) {
  if (!order.has(file)) {
    strongConnect(file);
  }
}

const importers = new Map();
for (const [file, { links }] of files) {
  for (const { to } of links) {
    if (!importers.has(to)) {
      importers.set(to, new Set());
    }
    importers.get(to).add(file);
  }
}
const inSource = [...files.keys()].filter((f) => f.startsWith(sourceDir));
const barrels = inSource.filter((f) => files.get(f).barrel);
const smallOneImporter = inSource.filter(
  (f) => files.get(f).lines < 15 && importers.get(f)?.size === 1,
);
const unreached = inSource.filter((f) => !reached.has(f));

const percent = (n) => `${Math.round((100 * n) / inSource.length)}%`;
console.log(`${theme}: ${inSource.length} source files`);
console.log(`  entries named in the page HTML: ${entries.map(short).join(", ") || "none"}`);
console.log(
  `  reachable by Ctrl-click from them: ${inSource.length - unreached.length} (${percent(inSource.length - unreached.length)})`,
);
console.log(`  barrels (only re-export): ${barrels.length}`);
console.log(`  runtime import cycles: ${cycles.length}`);
console.log(`  files under 15 lines with one importer: ${smallOneImporter.length}`);
if (showLists) {
  for (const cycle of cycles) {
    console.log(`  cycle: ${cycle.join(" -> ")}`);
  }
  for (const file of unreached) {
    console.log(`  unreached: ${short(file)}`);
  }
  for (const file of barrels) {
    console.log(`  barrel: ${short(file)}`);
  }
  for (const file of smallOneImporter) {
    const [importer] = importers.get(file);
    console.log(`  small: ${short(file)} (${files.get(file).lines} lines) <- ${short(importer)}`);
  }
}
