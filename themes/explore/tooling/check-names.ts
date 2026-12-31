// Keeps cryptic short names out of src/ and tooling/ (ARCHITECTURE.md, "Class names" and
// "Where new code goes"). `npm run lint` runs it. It walks every file with the TypeScript compiler
// and reports each declared name that is cryptic: variables, parameters, functions, classes, types,
// interfaces, their members, enum members and import aliases.
//
// A name is cryptic when it has 1 or 2 characters, or 3 or more characters and no vowel (a e i o u)
// and no `y`: `nmk`, `bnd`, `cnt`. Names with a vowel are not judged: `cnt` fails, `count` passes.
// Name the thing in full; if a short name is right, add it to a list below with its reason.
//
//   node tooling/check-names.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import typescript from "typescript";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** Allowed anywhere, each with its reason. */
const ALLOWED: Record<string, string> = {
  i: "loop index",
  j: "loop index",
  k: "loop index",
  e: "event or caught error",
  x: "geometry",
  y: "geometry",
  z: "geometry",
  w: "geometry (width)",
  h: "geometry (height)",
  _: "unused",
  CD: "the page global, window.CD",
  id: "identifier, a whole word",
  ms: "milliseconds, a unit",
  t: "the translator; mirrors CD.t",
  tn: "the plural translator; mirrors CD.tn",
  ok: "a whole word (Response.ok)",
  go: "a whole word, a navigation call",
  up: "a whole word, the parent row",
  on: "a whole word, subscribe",
  at: "a whole word: 'fetched at', 'used at'",
  to: "a whole word: 'from' and 'to'",
  of: "a whole word, a method name on the row views",
  xp: "experience points: what the games call them, and a field of their files",
  in: "a whole word, and OpenAPI's name for where a parameter stands",
  dry: "a whole word",
  try: "a whole word",
  src: "the HTML attribute's name",
  css: "the file format's name",
  png: "the file format's name",
  gl: "a WebGL context, as all of WebGL's documentation calls it",
  html: "the markup language's name",
  CDN: "the content network's name; the cdn extension's id",
  cdn: "the content network's name; the cdn extension's id",
  en: "English: the manifest's `en` label and the `virtual:cd-en` module",
  ctx: "the Vite plugin context in tooling/plugin/ (Vite's own name for it)",
  $: "the id lookup helper (boot/dom.ts, core/dom.ts, the champion view's state/hero.ts)",
};

/** Single capital letters are type parameters (T, K, V). */
const TYPE_PARAMETER = /^[A-Z]$/;

/** A leading underscore: an unused parameter (`_m`), or a build-time define (`__GR__`). */
const UNDERSCORE = /^_/;

/**
 * Short names that cannot change because they are stored in users' browsers or sent by the server,
 * or are a runtime shape other code reads. Each is allowed in its own file only.
 */
const FIXED: { file: string; names: string[]; why: string }[] = [
  {
    file: "src/extensions/land/state/stored-digest.ts",
    names: "v p f lt lv lb lr pt pv pb pr c hm u n s nl np b d".split(" "),
    why: "localStorage cd.feed (the digest, its patch lists and the export stats): stored in users' browsers",
  },
  {
    file: "src/extensions/changes/state/files.ts",
    names: ["zh", "by"],
    why: "fields of /changes/lol/*.json, which the server writes: Chinese, and the stat a number is multiplied by",
  },
  {
    file: "src/lib/changed-numbers.ts",
    names: ["by"],
    why: "a field of /changes/lol/*.json, which the server writes: the stat a number is multiplied by",
  },
  {
    file: "src/workers/tiles/tree-file.ts",
    names: ["bc"],
    why: "a field of tree.bin, which the server writes: the kind of blocks that a computer's card reads",
  },
  {
    file: "src/lib/light-model/protocol.ts",
    names: ["bc"],
    why: "a kind of picture blocks, as WebGL's documentation calls it, in the table of model.bin",
  },
  {
    file: "src/extensions/interface/state/files.ts",
    names: ["fps"],
    why: "a field of cdragon/interface/pictures.json, which the server writes: the pictures of a film in a second",
  },
  {
    file: "src/extensions/numbers/state/files.ts",
    names: ["by"],
    why: "a field of cdragon/champions/*.json, which the server writes: the stat a number is multiplied by",
  },
  {
    file: "src/extensions/land/state/game.ts",
    names: "v p lt f pt pe".split(" "),
    why: "localStorage cd.feed.<game> (the cached game root): stored in users' browsers",
  },
  {
    file: "src/extensions/search/state/recent.ts",
    names: ["q", "f"],
    why: "localStorage cd.search.recent (query, filters): stored in users' browsers",
  },
  {
    file: "src/extensions/tftplan/state/data.ts",
    names: ["lm", "d"],
    why: "the tftplan cache in IndexedDB (Last-Modified, fetched at, data): stored in users' browsers",
  },
  {
    file: "src/workers/tftplan/protocol.ts",
    names: ["u"],
    why: "PlannerData.u (the units) is part of what the tftplan cache stores",
  },
  {
    file: "src/extensions/bin/state/fetch.ts",
    names: ["m", "d"],
    why: "the bin cache in IndexedDB (ETag, Last-Modified, data): stored in users' browsers",
  },
  {
    file: "src/extensions/details/state/preview.ts",
    names: ["c", "d"],
    why: "IndexedDB pv:<url> (text snippet, object count, file date): stored in users' browsers",
  },
  {
    file: "src/lib/search/types.ts",
    names: "bs ps p n nd ns".split(" "),
    why: "the search index in IndexedDB (Saved, Params): stored in users' browsers",
  },
  {
    file: "src/workers/search/cache.ts",
    names: ["v"],
    why: "the search index's meta row in IndexedDB: stored in users' browsers",
  },
  {
    file: "src/extensions/navmenu/state/sheet-history.ts",
    names: ["mm"],
    why: "history.state keys: entries in a visitor's session history carry them",
  },
  {
    file: "src/boot/route.ts",
    names: ["CDS"],
    why: "window.CDS: the status pages (pages/_404.html, _500.html) set it before boot runs",
  },
  {
    file: "src/boot/i18n.ts",
    names: ["el"],
    why: "boot code: the minifier picks its letters from the characters the source uses, so a longer name changes the inlined boot script's bytes",
  },
  {
    file: "src/lib/events.ts",
    names: ["kb"],
    why: "the cd:sel event's detail (`kb`: chosen with the keyboard), documented for extensions",
  },
];

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules") {
      continue;
    }
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      yield* files(path);
    } else if (/\.tsx?$/.test(name)) {
      yield path;
    }
  }
}

const isCryptic = (name: string): boolean => name.length <= 2 || !/[aeiouy]/i.test(name);

/**
 * `a` and `b` are allowed as the two parameters of a compare function: a function with exactly two
 * parameters inside a `.sort(...)` call, or inside a declaration named `compare...` or `by...`.
 */
function isCompare(candidate: typescript.Node): boolean {
  if (!typescript.isFunctionLike(candidate) || candidate.parameters.length !== 2) {
    return false;
  }
  for (let node: typescript.Node | undefined = candidate.parent; node; node = node.parent) {
    if (
      typescript.isCallExpression(node) &&
      typescript.isPropertyAccessExpression(node.expression) &&
      ["sort", "toSorted"].includes(node.expression.name.text)
    ) {
      return true;
    }
    if (
      (typescript.isVariableDeclaration(node) || typescript.isFunctionDeclaration(node)) &&
      node.name &&
      /^(compare|by)/.test(node.name.getText())
    ) {
      return true;
    }
    if (typescript.isBlock(node) || typescript.isSourceFile(node)) {
      return false;
    }
  }
  return false;
}

const problems: string[] = [];
/** the FIXED names that something used, as "file name", so a stale entry can be reported */
const used = new Set<string>();

function check(file: string, relativeFile: string): void {
  const source = typescript.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    typescript.ScriptTarget.Latest,
    true,
    file.endsWith("x") ? typescript.ScriptKind.TSX : typescript.ScriptKind.TS,
  );
  const fixed = new Set(
    FIXED.filter((entry) => entry.file === relativeFile).flatMap((entry) => entry.names),
  );

  function report(identifier: typescript.Node, name: string, isCompareParameter = false): void {
    if (!isCryptic(name)) {
      return;
    }
    if (name in ALLOWED || TYPE_PARAMETER.test(name) || UNDERSCORE.test(name)) {
      return;
    }
    if (isCompareParameter && (name === "a" || name === "b")) {
      return;
    }
    if (fixed.has(name)) {
      used.add(`${relativeFile} ${name}`);
      return;
    }
    const { line } = source.getLineAndCharacterOfPosition(identifier.getStart());
    problems.push(`${relativeFile}:${line + 1}: \`${name}\` is cryptic; name it in full`);
  }

  function declared(name: typescript.Node, isCompareParameter = false): void {
    if (typescript.isIdentifier(name) || typescript.isPrivateIdentifier(name)) {
      report(name, name.text, isCompareParameter);
    } else if (typescript.isStringLiteral(name)) {
      report(name, name.text, isCompareParameter);
    } else if (typescript.isObjectBindingPattern(name) || typescript.isArrayBindingPattern(name)) {
      for (const element of name.elements) {
        if (!typescript.isOmittedExpression(element)) {
          declared(element.name, isCompareParameter);
        }
      }
    }
  }

  function visit(node: typescript.Node): void {
    if (typescript.isVariableDeclaration(node)) {
      declared(node.name);
    } else if (typescript.isParameter(node)) {
      declared(node.name, isCompare(node.parent));
    } else if (
      typescript.isFunctionDeclaration(node) ||
      typescript.isFunctionExpression(node) ||
      typescript.isClassDeclaration(node) ||
      typescript.isClassExpression(node) ||
      typescript.isInterfaceDeclaration(node) ||
      typescript.isTypeAliasDeclaration(node) ||
      typescript.isEnumDeclaration(node) ||
      typescript.isEnumMember(node) ||
      typescript.isTypeParameterDeclaration(node)
    ) {
      if (node.name) {
        declared(node.name);
      }
    } else if (
      typescript.isMethodDeclaration(node) ||
      typescript.isPropertyDeclaration(node) ||
      typescript.isPropertySignature(node) ||
      typescript.isMethodSignature(node) ||
      typescript.isGetAccessor(node) ||
      typescript.isSetAccessor(node)
    ) {
      declared(node.name);
    } else if (typescript.isImportSpecifier(node) || typescript.isNamespaceImport(node)) {
      // an alias names a new binding; an unaliased import names the declaration's own name
      if (typescript.isNamespaceImport(node) || node.propertyName) {
        declared(node.name);
      }
    } else if (typescript.isImportClause(node) && node.name) {
      declared(node.name);
    }
    typescript.forEachChild(node, visit);
  }
  visit(source);
}

for (const dir of ["src", "tooling"]) {
  for (const file of files(join(ROOT, dir))) {
    check(file, relative(ROOT, file));
  }
}
for (const entry of FIXED) {
  for (const name of entry.names) {
    if (!used.has(`${entry.file} ${name}`)) {
      problems.push(
        `${entry.file}: \`${name}\` is listed in FIXED but nothing declares it; remove it`,
      );
    }
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} cryptic name(s) (tooling/check-names.ts)`);
  process.exit(1);
}
console.log("names: no cryptic names");
