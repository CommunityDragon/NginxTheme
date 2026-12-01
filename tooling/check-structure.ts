// The structure rules of a theme's src/ that tsc and Biome can't check (ARCHITECTURE.md, "Reading
// and writing a file"): no import cycles, no `export let`, no `&&` or `||` as a statement, no `++`
// or `--` inside another expression, an extension list that names every extension folder, a blank
// line around each top-level declaration that spans several lines, no new long function without
// a blank line in it, and no extension that puts things in the page by hand (the places, below).
// Each theme's `npm run lint` runs it; it prints every break and exits 1.
//
//   node ../../tooling/check-structure.ts            (from themes/<theme>/)
//   node ../../tooling/check-structure.ts --fix      (also adds the missing top-level blank lines)
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import typescript from "typescript";

const SOURCE_DIR = resolve("src");
const IS_FIX = process.argv.includes("--fix");

/** a function this long, with this many statements and no blank line, is a wall (R19) */
const WALL_LINES = 20;
const WALL_STATEMENTS = 5;

/** `a && b()` as a statement (R5) */
const LOGICAL_OPERATORS = new Set([
  typescript.SyntaxKind.AmpersandAmpersandToken,
  typescript.SyntaxKind.BarBarToken,
  typescript.SyntaxKind.QuestionQuestionToken,
]);

/**
 * Walls that stay, as "<file relative to src/> <function>", each with its reason. Hot code keeps
 * its loops in one piece (R9); everything else gets blank lines where its steps change.
 */
const KNOWN_WALLS: Record<string, string> = {};

/**
 * The ids of the elements an extension's things go into through ctx.render, mount and claim (the
 * `at` selectors of src/core/ext/places.ts). An extension that looks one up and puts something in
 * it, or puts something in the page's body or head, goes around those places.
 */
const PLACE_IDS = placeIds();

/** the DOM calls that put a node into (or next to) the element they are called on */
const INSERTIONS = new Set([
  "after",
  "append",
  "appendChild",
  "before",
  "insertAdjacentElement",
  "insertAdjacentHTML",
  "insertBefore",
  "prepend",
  "replaceChildren",
  "replaceWith",
]);

/** extension files that put something in the page's body themselves, each with its reason */
const OWN_MOUNTS: Record<string, string> = {
  "extensions/search/state/copy.ts":
    "the copy fallback's hidden textarea, removed in the same task",
  "extensions/vlist/state/names.ts": "the hidden boxes that measure a font's letter widths",
};

interface SourceFile {
  /** relative to src/ */
  name: string;
  path: string;
  tree: typescript.SourceFile;
}

const problems: string[] = [];
const sources = [...files(SOURCE_DIR)].map(parse);

checkCycles(sources);
for (const source of sources) {
  checkStatements(source);
  checkTopLevelGaps(source);
  checkWalls(source);
  if (source.name.startsWith("extensions/") && !OWN_MOUNTS[source.name]) {
    checkMounts(source);
  }
}
checkExtensionList();

if (problems.length > 0) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} structure rule(s) broken (tooling/check-structure.ts)`);
  process.exit(1);
}
console.log(
  "structure: no cycles, no export let, no statement-&&, no ++ in expressions, no walls, no hand mounts",
);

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

function parse(path: string): SourceFile {
  const kind = path.endsWith("x") ? typescript.ScriptKind.TSX : typescript.ScriptKind.TS;
  const text = readFileSync(path, "utf8");
  const tree = typescript.createSourceFile(path, text, typescript.ScriptTarget.Latest, true, kind);
  return { name: relative(SOURCE_DIR, path), path, tree };
}

function report(source: SourceFile, node: typescript.Node, why: string) {
  const { line } = source.tree.getLineAndCharacterOfPosition(node.getStart(source.tree));
  problems.push(`src/${source.name}:${line + 1}: ${why}`);
}

/**
 * A cycle of value imports: a module can run before the one it imports has set itself up. Type
 * imports and import() don't count; both are gone or deferred when the module runs.
 */
function checkCycles(all: SourceFile[]) {
  const byPath = new Map(all.map((source) => [source.path, source]));
  const imports = new Map(all.map((source) => [source.path, valueImports(source, byPath)]));
  for (const cycle of stronglyConnected(imports)) {
    const names = cycle.map((path) => `src/${relative(SOURCE_DIR, path)}`);
    problems.push(`import cycle: ${names.join(" → ")} → ${names[0]}`);
  }
}

/** the files under src/ this file imports values from */
function valueImports(source: SourceFile, byPath: Map<string, SourceFile>) {
  const targets: string[] = [];
  for (const statement of source.tree.statements) {
    const specifier = valueSpecifier(statement);
    if (specifier?.startsWith(".")) {
      const target = resolveFile(resolve(dirname(source.path), specifier), byPath);
      if (target) {
        targets.push(target);
      }
    }
  }
  return targets;
}

/** the module an import or export … from statement takes values from; undefined for types only */
function valueSpecifier(statement: typescript.Statement) {
  if (typescript.isImportDeclaration(statement)) {
    const clause = statement.importClause;
    const isTypeOnly = clause !== undefined && (clause.isTypeOnly || hasOnlyTypes(clause));
    return isTypeOnly ? undefined : (statement.moduleSpecifier as typescript.StringLiteral).text;
  }
  if (typescript.isExportDeclaration(statement) && statement.moduleSpecifier) {
    return statement.isTypeOnly
      ? undefined
      : (statement.moduleSpecifier as typescript.StringLiteral).text;
  }
  return undefined;
}

/** `import { type A, type B } from …`: nothing of it is left after compiling */
function hasOnlyTypes(clause: typescript.ImportClause) {
  const bindings = clause.namedBindings;
  if (clause.name || !bindings || !typescript.isNamedImports(bindings)) {
    return false;
  }
  return bindings.elements.length > 0 && bindings.elements.every((element) => element.isTypeOnly);
}

function resolveFile(base: string, byPath: Map<string, SourceFile>) {
  const candidates = [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")];
  return candidates.find((candidate) => byPath.has(candidate));
}

/** Tarjan's strongly connected components with more than one file (or a file importing itself) */
function stronglyConnected(imports: Map<string, string[]>) {
  const order = new Map<string, number>();
  const lowest = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const cycles: string[][] = [];
  for (const path of imports.keys()) {
    if (!order.has(path)) {
      visit(path);
    }
  }
  return cycles;

  function visit(path: string) {
    order.set(path, order.size);
    lowest.set(path, order.get(path) as number);
    stack.push(path);
    onStack.add(path);
    for (const target of imports.get(path) ?? []) {
      if (!order.has(target)) {
        visit(target);
        lowest.set(path, Math.min(lowest.get(path) as number, lowest.get(target) as number));
      } else if (onStack.has(target)) {
        lowest.set(path, Math.min(lowest.get(path) as number, order.get(target) as number));
      }
    }
    if (lowest.get(path) !== order.get(path)) {
      return;
    }
    const component: string[] = [];
    let member: string | undefined;
    do {
      member = stack.pop() as string;
      onStack.delete(member);
      component.push(member);
    } while (member !== path);
    const isSelfImport = imports.get(path)?.includes(path) === true;
    if (component.length > 1 || isSelfImport) {
      cycles.push(component.reverse());
    }
  }
}

/** R13 no `export let`; R5 no `&&`, `||` or `??` as a statement; R7 no `++` inside an expression */
function checkStatements(source: SourceFile) {
  visit(source.tree);

  function visit(node: typescript.Node) {
    if (isExportedLet(node)) {
      report(source, node, "`export let`: keep the variable private, export functions (R13)");
    }
    if (isLogicalStatement(node)) {
      report(source, node, "`&&` or `||` as a statement: write an `if` (R5)");
    }
    if (isNestedIncrement(node)) {
      report(source, node, "`++` or `--` inside an expression: make it its own statement (R7)");
    }
    typescript.forEachChild(node, visit);
  }
}

function isExportedLet(node: typescript.Node) {
  if (!typescript.isVariableStatement(node)) {
    return false;
  }
  const isExported = node.modifiers?.some(
    (modifier) => modifier.kind === typescript.SyntaxKind.ExportKeyword,
  );
  const isConst = (node.declarationList.flags & typescript.NodeFlags.Const) !== 0;
  return isExported === true && !isConst;
}

function isLogicalStatement(node: typescript.Node) {
  if (!typescript.isExpressionStatement(node)) {
    return false;
  }
  const expression = node.expression;
  return (
    typescript.isBinaryExpression(expression) &&
    LOGICAL_OPERATORS.has(expression.operatorToken.kind)
  );
}

function isNestedIncrement(node: typescript.Node) {
  const isUnary =
    typescript.isPrefixUnaryExpression(node) || typescript.isPostfixUnaryExpression(node);
  if (!isUnary) {
    return false;
  }
  const isStep =
    node.operator === typescript.SyntaxKind.PlusPlusToken ||
    node.operator === typescript.SyntaxKind.MinusMinusToken;
  return isStep && !standsAlone(node);
}

/** `i++;`, or the step of a for loop (`i++` or `i++, j--`) */
function standsAlone(node: typescript.Node): boolean {
  const parent = node.parent;
  if (typescript.isExpressionStatement(parent)) {
    return true;
  }
  if (typescript.isForStatement(parent)) {
    return parent.incrementor === node;
  }
  const isCommaList =
    typescript.isBinaryExpression(parent) &&
    parent.operatorToken.kind === typescript.SyntaxKind.CommaToken;
  return isCommaList && standsAlone(parent);
}

/**
 * R22: one blank line between two top-level statements when either spans more than one line;
 * a comment above a statement belongs to it. Imports stay together. --fix adds the line.
 */
function checkTopLevelGaps(source: SourceFile) {
  const tree = source.tree;
  const text = tree.text;
  const lineOf = (position: number) => tree.getLineAndCharacterOfPosition(position).line;
  const insertAt: number[] = [];
  const statements = tree.statements;
  for (let i = 1; i < statements.length; i++) {
    const previous = statements[i - 1];
    const next = statements[i];
    const isImportPair = isImportLike(previous) && isImportLike(next);
    const spansLines =
      lineOf(previous.end) > lineOf(previous.getStart(tree)) ||
      lineOf(next.end) > lineOf(next.getStart(tree));
    const between = text.slice(previous.end, next.getStart(tree));
    const hasGap = /\n[ \t]*\r?\n/.test(between);
    if (isImportPair || !spansLines || hasGap) {
      continue;
    }
    if (IS_FIX) {
      insertAt.push(previous.end + between.indexOf("\n") + 1);
    } else {
      report(source, next, "no blank line above this top-level declaration (R22; --fix adds it)");
    }
  }
  if (insertAt.length > 0) {
    let fixed = text;
    for (const position of insertAt.reverse()) {
      fixed = `${fixed.slice(0, position)}\n${fixed.slice(position)}`;
    }
    writeFileSync(source.path, fixed);
  }
}

function isImportLike(statement: typescript.Statement) {
  const isReexport = typescript.isExportDeclaration(statement) && statement.moduleSpecifier;
  return typescript.isImportDeclaration(statement) || isReexport === true;
}

/** R19: a long function with several steps and no blank line between any of them */
function checkWalls(source: SourceFile) {
  const tree = source.tree;
  const lines = tree.text.split("\n");
  const lineOf = (position: number) => tree.getLineAndCharacterOfPosition(position).line;
  visit(tree);

  function visit(node: typescript.Node) {
    const body = functionBody(node);
    if (body) {
      const open = lineOf(body.getStart(tree));
      const close = lineOf(body.end);
      const inner = lines.slice(open + 1, close);
      const isWall =
        inner.length >= WALL_LINES &&
        body.statements.length >= WALL_STATEMENTS &&
        inner.every((line) => line.trim() !== "");
      const key = `${source.name} ${functionName(node)}`;
      if (isWall && !(key in KNOWN_WALLS)) {
        report(source, node, `${inner.length} lines with no blank line: mark its steps (R19)`);
      }
    }
    typescript.forEachChild(node, visit);
  }
}

function functionBody(node: typescript.Node) {
  const isFunction =
    typescript.isFunctionDeclaration(node) ||
    typescript.isFunctionExpression(node) ||
    typescript.isArrowFunction(node) ||
    typescript.isMethodDeclaration(node);
  if (isFunction && node.body && typescript.isBlock(node.body)) {
    return node.body;
  }
  return undefined;
}

function functionName(node: typescript.Node) {
  const named = node as typescript.Node & { name?: typescript.Node };
  if (named.name && typescript.isIdentifier(named.name)) {
    return named.name.text;
  }
  const parent = node.parent;
  if (typescript.isVariableDeclaration(parent) && typescript.isIdentifier(parent.name)) {
    return parent.name.text;
  }
  return "(anonymous)";
}

function placeIds() {
  const path = join(SOURCE_DIR, "core", "ext", "places.ts");
  if (!existsSync(path)) {
    return new Set<string>();
  }
  const selectors = [...readFileSync(path, "utf8").matchAll(/\bat: "([^"]+)"/g)];
  return new Set(
    selectors.flatMap((match) => [...match[1].matchAll(/#([\w-]+)/g)].map((id) => id[1])),
  );
}

/**
 * An extension puts its things in the page through its ctx (src/extensions/README.md, "Where an
 * extension can put things"): no DOM insertion into, and no preact render() into, a place's element
 * it looked up itself, or the page's body or head; and no <style> of its own (ctx.style). Each is
 * undone when it turns off. A lookup counts directly, through closest(), a child query, `a || b`,
 * or a name that holds one (the name's nearest declaration: a parameter is not a lookup).
 */
function checkMounts(source: SourceFile) {
  // each scope's names: true for one that holds a place's element, or the body or head
  const scopes = new Map<typescript.Node, Map<string, boolean>>();
  const holds = (name: typescript.Identifier) => {
    for (let scope = scopeOf(name); scope; scope = scopeOf(scope)) {
      const isPage = scopes.get(scope)?.get(name.text);
      if (isPage !== undefined) {
        return isPage;
      }
    }
    return false;
  };

  // 1. the names, in source order (a name may hold a child query of one declared before it)
  const declare = (node: typescript.Node) => {
    const isNamed =
      (typescript.isVariableDeclaration(node) || typescript.isParameter(node)) &&
      typescript.isIdentifier(node.name);
    if (isNamed) {
      const scope = scopeOf(node) as typescript.Node;
      const names = scopes.get(scope) || new Map<string, boolean>();
      const isPage =
        typescript.isVariableDeclaration(node) &&
        node.initializer !== undefined &&
        isPageElement(node.initializer, holds);
      names.set((node.name as typescript.Identifier).text, isPage);
      scopes.set(scope, names);
    }
    typescript.forEachChild(node, declare);
  };
  declare(source.tree);

  // 2. the calls
  const check = (node: typescript.Node) => {
    if (typescript.isCallExpression(node)) {
      checkCall(node);
    }
    typescript.forEachChild(node, check);
  };
  check(source.tree);

  function checkCall(call: typescript.CallExpression) {
    const callee = unwrap(call.expression);
    const target = call.arguments[1];
    const isRenderIntoPage =
      typescript.isIdentifier(callee) &&
      callee.text === "render" &&
      target !== undefined &&
      isPageElement(target, holds);
    if (isRenderIntoPage) {
      report(source, call, "render() into the page: use ctx.render into a place");
    }
    if (!typescript.isPropertyAccessExpression(callee)) {
      return;
    }
    const method = callee.name.text;
    if (INSERTIONS.has(method) && isPageElement(callee.expression, holds)) {
      report(
        source,
        call,
        `${method}() into the page: mount or render into a place (ctx.mount, ctx.render)`,
      );
    }
    const isStyleElement =
      method === "createElement" && stringArgument(call)?.toLowerCase() === "style";
    if (isStyleElement) {
      report(source, call, "a <style> of its own: use ctx.style, which goes when it turns off");
    }
  }
}

/** the node a declaration's name belongs to: its block, function (a parameter) or file */
function scopeOf(node: typescript.Node): typescript.Node | undefined {
  let scope = node.parent;
  while (scope && !isScope(scope)) {
    scope = scope.parent;
  }
  return scope;
}

function isScope(node: typescript.Node) {
  return (
    typescript.isSourceFile(node) ||
    typescript.isBlock(node) ||
    typescript.isFunctionLike(node) ||
    typescript.isForStatement(node) ||
    typescript.isForOfStatement(node) ||
    typescript.isForInStatement(node) ||
    typescript.isCaseBlock(node)
  );
}

/** `document.body`, `document.head`, a lookup of a place's element (`getElementById("side")`,
 *  `querySelector("#center>.pathbar")`, `$("nav")`, `x.closest("#no")`), a child query of one,
 *  `a || b` with either one, or a name that `holds` one */
function isPageElement(
  expression: typescript.Expression,
  holds: (name: typescript.Identifier) => boolean,
): boolean {
  const node = unwrap(expression);
  if (typescript.isIdentifier(node)) {
    return holds(node);
  }
  if (typescript.isBinaryExpression(node)) {
    const kind = node.operatorToken.kind;
    const isEither =
      kind === typescript.SyntaxKind.BarBarToken ||
      kind === typescript.SyntaxKind.QuestionQuestionToken;
    return isEither && (isPageElement(node.left, holds) || isPageElement(node.right, holds));
  }
  if (typescript.isPropertyAccessExpression(node)) {
    const isBodyOrHead = node.name.text === "body" || node.name.text === "head";
    const owner = unwrap(node.expression);
    return isBodyOrHead && typescript.isIdentifier(owner) && /^doc(ument)?$/.test(owner.text);
  }
  if (!typescript.isCallExpression(node)) {
    return false;
  }
  const callee = unwrap(node.expression);
  const name = typescript.isPropertyAccessExpression(callee)
    ? callee.name.text
    : typescript.isIdentifier(callee) && callee.text;
  const argument = stringArgument(node);
  if (argument === undefined) {
    return false;
  }
  if (name === "getElementById" || name === "$") {
    return PLACE_IDS.has(argument);
  }
  const isQuery = name === "querySelector" || name === "closest";
  const isChildQuery =
    isQuery &&
    typescript.isPropertyAccessExpression(callee) &&
    isPageElement(callee.expression, holds);
  // ids outside attribute selectors (a[href="#land"] names no element)
  const ids = [...argument.replace(/\[[^\]]*\]/g, "").matchAll(/#([\w-]+)/g)];
  return isChildQuery || (isQuery && ids.some((id) => PLACE_IDS.has(id[1])));
}

/** the expression under `( )`, `!`, `as` and `satisfies` */
function unwrap(expression: typescript.Expression): typescript.Expression {
  const isWrapper =
    typescript.isParenthesizedExpression(expression) ||
    typescript.isNonNullExpression(expression) ||
    typescript.isAsExpression(expression) ||
    typescript.isSatisfiesExpression(expression);
  return isWrapper ? unwrap(expression.expression) : expression;
}

function stringArgument(call: typescript.CallExpression) {
  const first = call.arguments[0];
  return first && typescript.isStringLiteralLike(first) ? first.text : undefined;
}

/** every extension folder (one with a manifest.ts) is in src/extensions/index.ts, and only those */
function checkExtensionList() {
  const listPath = join(SOURCE_DIR, "extensions", "index.ts");
  if (!existsSync(listPath)) {
    return;
  }
  const list = readFileSync(listPath, "utf8");
  const listed = new Set(
    [...list.matchAll(/from "\.\/([^/"]+)\/manifest"/g)].map((match) => match[1]),
  );
  const folders = readdirSync(join(SOURCE_DIR, "extensions")).filter((name) =>
    existsSync(join(SOURCE_DIR, "extensions", name, "manifest.ts")),
  );
  for (const folder of folders) {
    if (!listed.has(folder)) {
      problems.push(`src/extensions/index.ts: the ${folder} extension is missing from the list`);
    }
  }
  for (const name of listed) {
    if (!folders.includes(name)) {
      problems.push(`src/extensions/index.ts: ${name} is listed but has no ${name}/manifest.ts`);
    }
  }
}
