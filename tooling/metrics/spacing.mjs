// Vertical spacing audit: blank-line share, "walls" (long function bodies with no blank line),
// longest unbroken run, blank lines hugging braces, top-level declarations with no gap,
// and helper-before-caller vs caller-before-helper order within a file.
//   node tooling/metrics/spacing.mjs <raw|explore|shared> [--list] [--json out.json]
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
const isFn = (n) =>
  ts.isFunctionDeclaration(n) ||
  ts.isFunctionExpression(n) ||
  ts.isArrowFunction(n) ||
  ts.isMethodDeclaration(n);
const files = [];
const fns = [];
let totalLines = 0,
  blankLines = 0,
  hugOpen = 0,
  hugClose = 0,
  doubleBlank = 0,
  topNoGap = 0,
  topPairs = 0;
let calleeAbove = 0,
  calleeBelow = 0;
for (const path of walk(root)) {
  const text = readFileSync(path, "utf8");
  const lines = text.split("\n");
  if (lines.at(-1) === "") {
    lines.pop();
  }
  const blank = lines.map((l) => l.trim() === "");
  totalLines += lines.length;
  blankLines += blank.filter(Boolean).length;
  for (let i = 1; i < lines.length; i++) {
    if (blank[i] && blank[i - 1]) {
      doubleBlank++;
    }
  }
  const sf = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line;
  const rel = relative(root, path);
  // top-level declarations (not imports) separated by no blank line, when either spans >1 line
  const tops = sf.statements.filter((s) => !ts.isImportDeclaration(s));
  for (let i = 1; i < tops.length; i++) {
    const a = tops[i - 1],
      b = tops[i];
    const aEnd = lineOf(a.end),
      bStart = lineOf(b.getStart(sf));
    const multi = aEnd > lineOf(a.getStart(sf)) || lineOf(b.end) > bStart;
    if (!multi) {
      continue;
    }
    topPairs++;
    // comments between count as attached to b; check the line just above b's leading comment
    const fullStart = lineOf(
      b.getFullStart() + (b.getFullText(sf).length - b.getFullText(sf).trimStart().length),
    );
    if (fullStart === aEnd + 1) {
      topNoGap++;
    }
  }
  // order: for each top-level function used by another top-level function in the same file,
  // is the helper declared above or below its first caller?
  const declLine = new Map();
  for (const s of tops) {
    if (ts.isFunctionDeclaration(s) && s.name) {
      declLine.set(s.name.text, lineOf(s.getStart(sf)));
    }
    if (ts.isVariableStatement(s)) {
      for (const d of s.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && d.initializer && isFn(d.initializer)) {
          declLine.set(d.name.text, lineOf(s.getStart(sf)));
        }
      }
    }
  }
  for (const s of tops) {
    const own = declaredName(s);
    if (!own || !declLine.has(own)) {
      continue;
    }
    const seen = new Set();
    const scan = (n) => {
      if (
        ts.isIdentifier(n) &&
        declLine.has(n.text) &&
        n.text !== own &&
        !seen.has(n.text) &&
        ts.isCallExpression(n.parent) &&
        n.parent.expression === n
      ) {
        seen.add(n.text);
        if (declLine.get(n.text) < declLine.get(own)) {
          calleeAbove++;
        } else {
          calleeBelow++;
        }
      }
      ts.forEachChild(n, scan);
    };
    scan(s);
  }
  const visit = (n, depth) => {
    if (isFn(n) && n.body && ts.isBlock(n.body)) {
      const open = lineOf(n.body.getStart(sf)),
        close = lineOf(n.body.end);
      if (blank[open + 1]) {
        hugOpen++;
      }
      if (close - 1 > open && blank[close - 1]) {
        hugClose++;
      }
      if (depth === 0 || close - open >= 15) {
        const inner = blank.slice(open + 1, close);
        let run = 0,
          longest = 0;
        for (const b of inner) {
          run = b ? 0 : run + 1;
          longest = Math.max(longest, run);
        }
        const blanks = inner.filter(Boolean).length;
        const name = functionName(n);
        fns.push({
          file: rel,
          line: open + 1,
          name,
          bodyLines: inner.length,
          blanks,
          stmts: n.body.statements.length,
          longestRun: longest,
          share: inner.length ? blanks / inner.length : 0,
          top: depth === 0,
        });
      }
      ts.forEachChild(n, (c) => visit(c, depth + 1));
      return;
    }
    ts.forEachChild(n, (c) => visit(c, depth));
  };
  visit(sf, 0);
  files.push({ file: rel, lines: lines.length, blank: blank.filter(Boolean).length });
}
const top = fns.filter((f) => f.top);
const big = top.filter((f) => f.bodyLines >= 20);
const pct = (arr, p) => {
  const s = [...arr].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0;
};
const summary = {
  theme,
  files: files.length,
  lines: totalLines,
  blankShare: +(blankLines / totalLines).toFixed(3),
  fileBlankShare: {
    p10: +pct(
      files.map((f) => f.blank / f.lines),
      0.1,
    ).toFixed(3),
    median: +pct(
      files.map((f) => f.blank / f.lines),
      0.5,
    ).toFixed(3),
    p90: +pct(
      files.map((f) => f.blank / f.lines),
      0.9,
    ).toFixed(3),
  },
  topFunctionsOver20Lines: big.length,
  wallsOver20NoBlank: big.filter((f) => f.blanks === 0).length,
  // a wall that has steps to separate: 5+ top-level statements, 0 blank lines
  stepWalls: big.filter((f) => f.blanks === 0 && f.stmts >= 5).length,
  // one or two huge statements (a JSX return, one chain): blank lines can't help, extraction can
  singleStatementGiants: big.filter((f) => f.stmts <= 2 && f.bodyLines >= 40).length,
  longestRunOver25: top.filter((f) => f.longestRun > 25).length,
  bigFnBlankShareMedian: +pct(
    big.map((f) => f.share),
    0.5,
  ).toFixed(3),
  blankAfterOpenBrace: hugOpen,
  blankBeforeCloseBrace: hugClose,
  doubleBlank,
  topLevelMultiLinePairs: topPairs,
  topLevelNoGap: topNoGap,
  sameFileHelperAboveCaller: calleeAbove,
  sameFileHelperBelowCaller: calleeBelow,
};
const report = {
  summary,
  walls: big
    .filter((f) => f.blanks === 0)
    .sort((a, b) => b.bodyLines - a.bodyLines)
    .slice(0, 12)
    .map((f) => `${f.bodyLines} lines, 0 blank\t${f.file}:${f.line} ${f.name}`),
  longestRuns: [...top]
    .sort((a, b) => b.longestRun - a.longestRun)
    .slice(0, 12)
    .map((f) => `${f.longestRun} unbroken of ${f.bodyLines}\t${f.file}:${f.line} ${f.name}`),
  densestFiles: [...files]
    .filter((f) => f.lines >= 60)
    .sort((a, b) => a.blank / a.lines - b.blank / b.lines)
    .slice(0, 8)
    .map((f) => `${((f.blank / f.lines) * 100).toFixed(1)}% of ${f.lines}\t${f.file}`),
};
if (out) {
  writeFileSync(out, JSON.stringify({ report, fns, files }, null, 1));
}
console.log(JSON.stringify(showLists ? report : report.summary, null, 1));

/** the name a top-level function or variable statement declares; null for anything else */
function declaredName(s) {
  if (ts.isFunctionDeclaration(s) && s.name) {
    return s.name.text;
  }
  const first = ts.isVariableStatement(s) ? s.declarationList.declarations[0] : undefined;
  if (first && ts.isIdentifier(first.name)) {
    return first.name.text;
  }
  return null;
}

/** a function's own name, else the variable it is assigned to, else "(anonymous)" */
function functionName(n) {
  if (n.name && ts.isIdentifier(n.name)) {
    return n.name.text;
  }
  if (ts.isVariableDeclaration(n.parent) && ts.isIdentifier(n.parent.name)) {
    return n.parent.name.text;
  }
  return "(anonymous)";
}
