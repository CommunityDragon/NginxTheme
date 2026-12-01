// Readability audit for one theme: per-function cognitive complexity (SonarSource rules, simplified),
// nesting, length, short names, module-level mutable state, bit tricks and "atoms of confusion".
//   node tooling/metrics/readability.mjs <raw|explore|shared> [--list] [--json out.json]
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const theme = process.argv[2];
const jsonAt = process.argv.indexOf("--json");
const out = jsonAt > 0 ? process.argv[jsonAt + 1] : null;
const showLists = process.argv.includes("--list");
const ts = createRequire(join(repo, "package.json"))("typescript");
const root = theme === "shared" ? join(repo, "shared") : join(repo, "themes", theme, "src");
const walk = (d) =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    if (f === "node_modules" || f.startsWith(".")) {
      return [];
    }
    if (statSync(p).isDirectory()) {
      return walk(p);
    }
    const isSource = /\.(ts|tsx)$/.test(f) && !f.endsWith(".d.ts");
    return isSource ? [p] : [];
  });
const LOOP_OK = new Set([
  "i",
  "j",
  "k",
  "n",
  "e",
  "_",
  "x",
  "y",
  "a",
  "b",
  "id",
  "el",
  "ev",
  "fn",
  "cb",
  "ok",
  "to",
  "at",
  "of",
  "on",
  "up",
]);
const K = ts.SyntaxKind;
const files = [];
for (const path of walk(root)) {
  const text = readFileSync(path, "utf8");
  const sf = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line;
  const file = {
    file: relative(root, path),
    lines: text.split("\n").filter((l) => l.trim()).length,
    commentLines: text.split("\n").filter((l) => /^\s*(\/\/|\/\*|\*)/.test(l)).length,
    moduleLets: [],
    shortNames: [],
    bitOps: 0,
    looseEq: 0,
    assignInCond: 0,
    incInExpr: 0,
    comma: 0,
    nestedTernary: 0,
    doubleBang: 0,
    shortCircuitStmt: 0,
    nonNull: 0,
    anyType: 0,
    functions: [],
    cdEvents: 0,
    imports: 0,
  };
  const fnStack = [];
  const fnName = (n) => {
    if (n.name && ts.isIdentifier(n.name)) {
      return n.name.text;
    }
    const p = n.parent;
    if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) {
      return p.name.text;
    }
    if (p && ts.isPropertyAssignment(p) && p.name) {
      return p.name.getText(sf);
    }
    if (p && ts.isCallExpression(p)) {
      return `(callback in ${p.expression.getText(sf).slice(0, 30)})`;
    }
    return "(anonymous)";
  };
  const isFn = (n) =>
    ts.isFunctionDeclaration(n) ||
    ts.isFunctionExpression(n) ||
    ts.isArrowFunction(n) ||
    ts.isMethodDeclaration(n) ||
    ts.isGetAccessor(n) ||
    ts.isSetAccessor(n) ||
    ts.isConstructorDeclaration(n);
  const logicalOps = new Set([K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken]);
  const bitOps = new Set([
    K.AmpersandToken,
    K.BarToken,
    K.CaretToken,
    K.LessThanLessThanToken,
    K.GreaterThanGreaterThanToken,
    K.GreaterThanGreaterThanGreaterThanToken,
    K.AmpersandEqualsToken,
    K.BarEqualsToken,
    K.CaretEqualsToken,
  ]);
  const visit = (n, nesting) => {
    const fn = fnStack[fnStack.length - 1];
    const add = (inc) => {
      if (fn) {
        fn.cc += inc;
      }
    };
    if (n.kind === K.ImportDeclaration) {
      file.imports++;
    }
    // short declared names
    if (
      (ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isFunctionDeclaration(n)) &&
      n.name &&
      ts.isIdentifier(n.name)
    ) {
      const nm = n.name.text;
      if (nm.length <= 2 && !LOOP_OK.has(nm)) {
        file.shortNames.push(nm);
      }
    }
    // module-level let
    if (
      ts.isVariableStatement(n) &&
      n.parent === sf &&
      n.declarationList.flags & ts.NodeFlags.Let
    ) {
      for (const d of n.declarationList.declarations) {
        file.moduleLets.push(d.name.getText(sf));
      }
    }
    if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind;
      if (bitOps.has(op)) {
        file.bitOps++;
      }
      if (op === K.EqualsEqualsToken || op === K.ExclamationEqualsToken) {
        file.looseEq++;
      }
      if (op === K.CommaToken) {
        file.comma++;
      }
      if (logicalOps.has(op)) {
        // +1 per sequence of the same operator (SonarSource)
        const p = n.parent;
        if (!(p && ts.isBinaryExpression(p) && p.operatorToken.kind === op)) {
          add(1);
        }
        if (ts.isExpressionStatement(n.parent)) {
          file.shortCircuitStmt++;
        }
      }
    }
    if (n.kind === K.TildeToken || (ts.isPrefixUnaryExpression(n) && n.operator === K.TildeToken)) {
      file.bitOps++;
    }
    if (
      ts.isPrefixUnaryExpression(n) &&
      n.operator === K.ExclamationToken &&
      ts.isPrefixUnaryExpression(n.operand) &&
      n.operand.operator === K.ExclamationToken
    ) {
      file.doubleBang++;
    }
    if (
      (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) &&
      (n.operator === K.PlusPlusToken || n.operator === K.MinusMinusToken)
    ) {
      if (!ts.isExpressionStatement(n.parent) && !ts.isForStatement(n.parent)) {
        file.incInExpr++;
      }
    }
    if (ts.isNonNullExpression(n)) {
      file.nonNull++;
    }
    if (n.kind === K.AnyKeyword) {
      file.anyType++;
    }
    if (ts.isStringLiteral(n) && /^cd:/.test(n.text)) {
      file.cdEvents++;
    }
    const cond = conditionOf(n);
    if (cond) {
      let found = false;
      const scan = (c) => {
        if (
          ts.isBinaryExpression(c) &&
          c.operatorToken.kind >= K.FirstAssignment &&
          c.operatorToken.kind <= K.LastAssignment
        ) {
          found = true;
        }
        if (!isFn(c)) {
          ts.forEachChild(c, scan);
        }
      };
      scan(cond);
      if (found) {
        file.assignInCond++;
      }
    }
    if (
      ts.isConditionalExpression(n) &&
      (ts.isConditionalExpression(n.whenTrue) || ts.isConditionalExpression(n.whenFalse))
    ) {
      file.nestedTernary++;
    }

    if (isFn(n)) {
      const start = lineOf(n.getStart(sf)),
        end = lineOf(n.end);
      const rec = {
        name: fnName(n),
        line: start + 1,
        length: end - start + 1,
        cc: 0,
        maxNest: 0,
        params: n.parameters.length,
      };
      fnStack.push(rec);
      // a nested function adds nesting but no increment; top-level functions start at 0
      const inner = fnStack.length > 1 ? nesting + 1 : 0;
      ts.forEachChild(n, (c) => visit(c, inner));
      fnStack.pop();
      // fold nested callbacks into their parent's score (Sonar counts them inside the outer method)
      const parent = fnStack[fnStack.length - 1];
      if (parent) {
        parent.cc += rec.cc;
        parent.maxNest = Math.max(parent.maxNest, rec.maxNest);
      } else {
        file.functions.push(rec);
      }
      return;
    }
    const structural =
      ts.isIfStatement(n) ||
      ts.isForStatement(n) ||
      ts.isForInStatement(n) ||
      ts.isForOfStatement(n) ||
      ts.isWhileStatement(n) ||
      ts.isDoStatement(n) ||
      ts.isSwitchStatement(n) ||
      ts.isCatchClause(n) ||
      ts.isConditionalExpression(n);
    if (structural) {
      const isElseIf =
        ts.isIfStatement(n) &&
        n.parent &&
        ts.isIfStatement(n.parent) &&
        n.parent.elseStatement === n;
      add(isElseIf ? 1 : 1 + nesting);
      if (fn) {
        fn.maxNest = Math.max(fn.maxNest, nesting + 1);
      }
      if (ts.isIfStatement(n)) {
        visit(n.expression, nesting);
        visit(n.thenStatement, nesting + 1);
        if (n.elseStatement) {
          if (ts.isIfStatement(n.elseStatement)) {
            visit(n.elseStatement, nesting);
          } else {
            add(1);
            visit(n.elseStatement, nesting + 1);
          }
        }
        return;
      }
      ts.forEachChild(n, (c) => visit(c, nesting + 1));
      return;
    }
    if ((ts.isBreakStatement(n) || ts.isContinueStatement(n)) && n.label) {
      add(1);
    }
    ts.forEachChild(n, (c) => visit(c, nesting));
  };
  visit(sf, 0);
  files.push(file);
}
const fns = files.flatMap((f) => f.functions.map((fn) => ({ ...fn, file: f.file })));
const pct = (arr, p) => {
  const s = [...arr].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0;
};
const sum = (k) => files.reduce((a, f) => a + (Array.isArray(f[k]) ? f[k].length : f[k]), 0);
const summary = {
  theme,
  files: files.length,
  lines: sum("lines"),
  functions: fns.length,
  fileLines: {
    median: pct(
      files.map((f) => f.lines),
      0.5,
    ),
    p90: pct(
      files.map((f) => f.lines),
      0.9,
    ),
    max: Math.max(...files.map((f) => f.lines)),
  },
  fnLength: {
    median: pct(
      fns.map((f) => f.length),
      0.5,
    ),
    p90: pct(
      fns.map((f) => f.length),
      0.9,
    ),
    over40: fns.filter((f) => f.length > 40).length,
  },
  cc: {
    median: pct(
      fns.map((f) => f.cc),
      0.5,
    ),
    p90: pct(
      fns.map((f) => f.cc),
      0.9,
    ),
    over15: fns.filter((f) => f.cc > 15).length,
    over25: fns.filter((f) => f.cc > 25).length,
  },
  nest: { over3: fns.filter((f) => f.maxNest > 3).length },
  moduleLets: sum("moduleLets"),
  filesWithModuleLets: files.filter((f) => f.moduleLets.length).length,
  shortNames: sum("shortNames"),
  bitOps: sum("bitOps"),
  looseEq: sum("looseEq"),
  assignInCond: sum("assignInCond"),
  incInExpr: sum("incInExpr"),
  comma: sum("comma"),
  nestedTernary: sum("nestedTernary"),
  doubleBang: sum("doubleBang"),
  shortCircuitStmt: sum("shortCircuitStmt"),
  nonNull: sum("nonNull"),
  anyType: sum("anyType"),
  commentShare: +(sum("commentLines") / sum("lines")).toFixed(2),
  filesUnder15Lines: files.filter((f) => f.lines < 15).length,
};
const top = (arr, k, n = 12) => [...arr].sort((a, b) => b[k] - a[k]).slice(0, n);
const short = {};
for (const f of files) {
  for (const s of f.shortNames) {
    short[s] = (short[s] || 0) + 1;
  }
}
const report = {
  summary,
  worstCC: top(fns, "cc").map(
    (f) => `${f.cc}\t${f.maxNest}\t${f.length}\t${f.file}:${f.line} ${f.name}`,
  ),
  longest: top(fns, "length").map((f) => `${f.length}\t${f.file}:${f.line} ${f.name}`),
  mostLets: top(
    files.map((f) => ({ ...f, n: f.moduleLets.length })),
    "n",
  )
    .filter((f) => f.n)
    .map((f) => `${f.n}\t${f.file}: ${f.moduleLets.join(", ")}`),
  shortNameCounts: Object.entries(short)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30),
  mostShortNames: top(
    files.map((f) => ({ ...f, n: f.shortNames.length })),
    "n",
  )
    .filter((f) => f.n)
    .map((f) => `${f.n}\t${f.file}`),
  mostBitOps: top(files, "bitOps", 8)
    .filter((f) => f.bitOps)
    .map((f) => `${f.bitOps}\t${f.file}`),
  atoms: top(
    files.map((f) => ({
      ...f,
      n: f.assignInCond + f.incInExpr + f.comma + f.nestedTernary + f.looseEq + f.shortCircuitStmt,
    })),
    "n",
    10,
  )
    .filter((f) => f.n)
    .map(
      (f) =>
        `${f.n}\t${f.file} (assignInCond ${f.assignInCond}, incInExpr ${f.incInExpr}, comma ${f.comma}, nestedTernary ${f.nestedTernary}, ==${f.looseEq}, a&&b(); ${f.shortCircuitStmt})`,
    ),
  biggestFiles: top(files, "lines", 10).map((f) => `${f.lines}\t${f.file}`),
};
if (out) {
  writeFileSync(out, JSON.stringify({ report, files }, null, 1));
}
console.log(JSON.stringify(showLists ? report : report.summary, null, 1));

/** the condition an if, while, do or ?: tests; null for any other node */
function conditionOf(n) {
  if (ts.isIfStatement(n) || ts.isWhileStatement(n) || ts.isDoStatement(n)) {
    return n.expression;
  }
  if (ts.isConditionalExpression(n)) {
    return n.condition;
  }
  return null;
}
