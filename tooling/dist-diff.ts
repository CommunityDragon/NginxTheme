// Structural diff of two theme builds, for refactors that should change little or nothing.
//
//   node tooling/dist-diff.ts <distA> <distB> [--order <unminA> <unminB>] [--allow <regex>]
//
// Content hashes in file names and references are replaced with "H", so a file whose only change
// is a hash it refers to compares equal. A changed page is diffed as HTML tokens, its inline
// <style> as CSS rules and its inline <script> as JS statements; a changed .js file as JS
// statements and a changed .css file as CSS rules.
//
// --order compares unminified builds of the same two versions (vite build --minify false). For
// every script (the inline page script and each r/*.js) it lists the top-level statements that
// run something, in order, and fails unless both lists are equal. Function declarations and
// declarations of constants, functions and fresh objects may move freely. A declaration that
// reads one of the ambient values matched by ALLOWED (or --allow) may move too, with a note; the
// other statements are compared without these reads, so such a move is never put down to them.
//
// Exit code: 0 when nothing differs, 1 otherwise. With --order, 0 when nothing moved that may not.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { argv, exit } from 'node:process'
import type { Node, Program } from 'estree'
import { parseAst } from 'vite'

// Matches "name.<8-char content hash>.ext" for the asset types the build hashes.
const HASH = /\b([\w-]+)\.[\w-]{8}\.(js|css|avif|webp|png|jpe?g|svg|ico|woff2?)\b/g

// Ambient reads that a declaration may do without being tied to its position (see --order).
const ALLOWED = [
  /\blocation\.pathname\b/,
  /\bdocument\.documentElement\b/,
  /\$\(\s*["']#nav["']\s*\)/,
  /\bmatchMedia\(/,
  /\bDate\.now\(\)/,
  /\bnew Date\(\)/,
  /\b(local|session)Storage\.getItem\(/,
]

const unhash = (text: string) => text.replace(HASH, '$1.H.$2')

/** Every file under `root`, keyed by its unhashed path relative to `root`; the value is the real path. */
function files(root: string): Map<string, string> {
  const found = new Map<string, string>()
  const walk = (directory: string) => {
    for (const name of readdirSync(directory)) {
      const path = join(directory, name)
      if (statSync(path).isDirectory()) walk(path)
      else found.set(unhash(relative(root, path)), path)
    }
  }
  walk(root)
  return found
}

// --- sequence diff -------------------------------------------------------------------------
type Op = { op: '=' | '-' | '+'; left?: string; right?: string }

/** Line-diff of two string lists, from their longest common subsequence. */
function diff(left: string[], right: string[]): Op[] {
  // Trim what both lists share at the start and the end, so the table below only covers the middle.
  let prefixLength = 0
  while (prefixLength < left.length && prefixLength < right.length && left[prefixLength] === right[prefixLength]) {
    prefixLength++
  }
  let suffixLength = 0
  while (
    suffixLength < left.length - prefixLength &&
    suffixLength < right.length - prefixLength &&
    left[left.length - 1 - suffixLength] === right[right.length - 1 - suffixLength]
  ) {
    suffixLength++
  }
  const leftMiddle = left.slice(prefixLength, left.length - suffixLength)
  const rightMiddle = right.slice(prefixLength, right.length - suffixLength)
  const leftCount = leftMiddle.length
  const rightCount = rightMiddle.length
  const rowWidth = rightCount + 1

  // commonLength[i * rowWidth + j] = length of the longest common subsequence of leftMiddle[i..] and rightMiddle[j..]
  const commonLength = new Uint32Array((leftCount + 1) * rowWidth)
  for (let i = leftCount - 1; i >= 0; i--) {
    for (let j = rightCount - 1; j >= 0; j--) {
      if (leftMiddle[i] === rightMiddle[j]) {
        commonLength[i * rowWidth + j] = commonLength[(i + 1) * rowWidth + j + 1] + 1
      } else {
        commonLength[i * rowWidth + j] = Math.max(
          commonLength[(i + 1) * rowWidth + j],
          commonLength[i * rowWidth + j + 1],
        )
      }
    }
  }

  const ops: Op[] = left.slice(0, prefixLength).map(line => ({ op: '=', left: line, right: line }))
  let i = 0
  let j = 0
  while (i < leftCount || j < rightCount) {
    if (i < leftCount && j < rightCount && leftMiddle[i] === rightMiddle[j]) {
      ops.push({ op: '=', left: leftMiddle[i++], right: rightMiddle[j++] })
    } else if (
      i < leftCount &&
      (j === rightCount || commonLength[(i + 1) * rowWidth + j] >= commonLength[i * rowWidth + j + 1])
    ) {
      ops.push({ op: '-', left: leftMiddle[i++] })
    } else {
      ops.push({ op: '+', right: rightMiddle[j++] })
    }
  }
  for (const line of left.slice(left.length - suffixLength)) ops.push({ op: '=', left: line, right: line })
  return ops
}

/** Collapses whitespace and cuts the text to `maxLength` characters, ending in an ellipsis. */
const clip = (text: string, maxLength = 160) => {
  const collapsed = text.replace(/\s+/g, ' ').trim()
  return collapsed.length > maxLength ? `${collapsed.slice(0, maxLength - 1)}…` : collapsed
}

/** Prints what differs between two lists and returns how many entries differ; 0 prints nothing. */
function report(label: string, before: string[], after: string[], limit = 40): number {
  const changed = diff(before, after).filter(entry => entry.op !== '=')
  if (!changed.length) return 0
  const removedCount = changed.filter(entry => entry.op === '-').length
  const addedCount = changed.filter(entry => entry.op === '+').length
  console.log(`  ${label}: ${removedCount} removed, ${addedCount} added`)
  const shown = changed.slice(0, limit)
  for (let index = 0; index < shown.length; index++) {
    const entry = shown[index]
    const next = shown[index + 1]
    // a statement or rule that changed in place: show where
    if (entry.op === '-' && next?.op === '+' && entry.left && next.right) {
      console.log(`    ~ ${change(entry.left, next.right)}`)
      index++
    } else {
      console.log(`    ${entry.op} ${clip((entry.op === '-' ? entry.left : entry.right) ?? '')}`)
    }
  }
  if (changed.length > limit) console.log(`    … ${changed.length - limit} more`)
  return changed.length
}

// "…context[old]context…" -> "[new]" around the first and last differing characters
function change(before: string, after: string, context = 40): string {
  let commonStart = 0
  while (commonStart < before.length && commonStart < after.length && before[commonStart] === after[commonStart]) {
    commonStart++
  }
  let commonEnd = 0
  while (
    commonEnd < before.length - commonStart &&
    commonEnd < after.length - commonStart &&
    before[before.length - 1 - commonEnd] === after[after.length - 1 - commonEnd]
  ) {
    commonEnd++
  }
  const head = before.slice(Math.max(0, commonStart - context), commonStart)
  const tail = before.slice(before.length - commonEnd, before.length - commonEnd + context)
  const oldPart = before.slice(commonStart, before.length - commonEnd)
  const newPart = after.slice(commonStart, after.length - commonEnd)
  return clip(`…${head}[${oldPart}]${tail}… -> [${newPart}]`, 240)
}

// --- HTML, CSS and JS splitting ------------------------------------------------------------
type Page = { tokens: string[]; styles: string[]; scripts: string[] }

/** Splits a page into its markup tokens and the bodies of its inline <style> and <script> elements. */
function page(html: string): Page {
  const styles: string[] = []
  const scripts: string[] = []
  // Each non-empty inline body is moved into styles/scripts and replaced by a placeholder such as "{style 1}".
  const masked = html.replace(
    /<(style|script)\b([^>]*)>([\s\S]*?)<\/\1>/gi,
    (element: string, tag: string, attributes: string, body: string) => {
      const isStyle = tag.toLowerCase() === 'style'
      const bodies = isStyle ? styles : scripts
      bodies.push(body)
      if (!body.trim()) return element
      const placeholder = `{${tag} ${isStyle ? styles.length : scripts.length}}`
      return `<${tag}${attributes}>${placeholder}</${tag}>`
    },
  )
  // The capture group keeps each tag as its own token between the text pieces.
  const tokens = masked.split(/(<[^>]*>)/).filter(token => token.trim())
  return { tokens, styles, scripts }
}

// top-level CSS blocks: "sel{…}", "@media …{…}", "@import …;"
function cssRules(css: string): string[] {
  const rules: string[] = []
  let depth = 0
  let start = 0
  let quote = ''
  const endRule = (index: number) => {
    rules.push(css.slice(start, index + 1).trim())
    start = index + 1
  }
  for (let i = 0; i < css.length; i++) {
    const char = css[i]
    if (quote) {
      // inside a string: skip escaped characters, leave at the closing quote
      if (char === '\\') i++
      else if (char === quote) quote = ''
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '/' && css[i + 1] === '*') {
      // skip the comment; an unterminated one runs to the end
      i = css.indexOf('*/', i + 2) + 1 || css.length
    } else if (char === '{') {
      depth++
    } else if (char === '}') {
      depth--
      if (depth === 0) endRule(i)
    } else if (char === ';' && depth === 0) {
      endRule(i)
    }
  }
  const rest = css.slice(start).trim()
  if (rest) rules.push(rest)
  return rules.filter(Boolean)
}

type Stmt = { text: string; node: Node }

const parse = (code: string): Program => parseAst(code) as unknown as Program

// The statements a script runs at its top level; looks through a single IIFE wrapper.
function topLevel(code: string): Stmt[] {
  const program = parse(code)
  let body: Node[] = program.body
  const onlyStatement = body.length === 1 ? body[0] : null
  if (onlyStatement?.type === 'ExpressionStatement') {
    let expression = onlyStatement.expression
    // `!function(){…}()` and the like
    if (expression.type === 'UnaryExpression') expression = expression.argument
    if (expression.type === 'CallExpression' && !expression.arguments.length) {
      const callee = expression.callee
      const isFunction = callee.type === 'ArrowFunctionExpression' || callee.type === 'FunctionExpression'
      if (isFunction && callee.body.type === 'BlockStatement') body = callee.body.body
    }
  }
  return body.map(node => {
    const { start, end } = node as Node & { start: number; end: number }
    return { node, text: code.slice(start, end) }
  })
}

function jsStatements(code: string): string[] {
  try {
    return topLevel(code).map(statement => statement.text)
  } catch (error) {
    return [`<unparsable: ${(error as Error).message}>`, ...code.split('\n')]
  }
}

// --- the movable / executable split for --order -----------------------------------------------
// Constructors whose `new` has no effect beyond making a fresh value.
const PURE_NEW = new Set([
  ...['Map', 'Set', 'WeakMap', 'WeakSet', 'RegExp', 'Array', 'Object', 'Intl.Collator', 'TextDecoder', 'TextEncoder'],
  ...['Uint8Array', 'Uint16Array', 'Uint32Array', 'Int32Array', 'Float64Array'],
])

/** "Map" for `new Map`, "Intl.Collator" for `new Intl.Collator`, "" for any other callee. */
function constructorName(callee: Node): string {
  if (callee.type === 'Identifier') return callee.name
  if (
    callee.type === 'MemberExpression' &&
    callee.object.type === 'Identifier' &&
    callee.property.type === 'Identifier'
  ) {
    return `${callee.object.name}.${callee.property.name}`
  }
  return ''
}

/** Whether evaluating the node can only make a value, with no side effect and no read of changing state. */
function pure(node: Node | null | undefined): boolean {
  if (!node) return true
  switch (node.type) {
    case 'Literal':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'ClassExpression':
    case 'Identifier':
      return true
    case 'TemplateLiteral':
      return node.expressions.every(pure)
    case 'ArrayExpression':
      return node.elements.every(element => !element || (element.type !== 'SpreadElement' && pure(element)))
    case 'ObjectExpression':
      return node.properties.every(
        property =>
          property.type === 'Property' &&
          (!property.computed || pure(property.key as Node)) &&
          pure(property.value as Node),
      )
    case 'UnaryExpression':
      return node.operator !== 'delete' && pure(node.argument)
    case 'BinaryExpression':
    case 'LogicalExpression':
      return pure(node.left as Node) && pure(node.right)
    case 'ConditionalExpression':
      return pure(node.test) && pure(node.consequent) && pure(node.alternate)
    case 'NewExpression':
      return (
        PURE_NEW.has(constructorName(node.callee)) &&
        node.arguments.every(argument => argument.type !== 'SpreadElement' && pure(argument))
      )
    default:
      return false
  }
}

// Rollup renames a binding that clashes with another module's as name$1, name$2, …
const normalize = (text: string) =>
  unhash(text)
    .replace(/\$\d+\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()

type Exec = { text: string; movable: boolean }

/** The top-level statements that run something, in order; movable ones only read an allowed ambient value. */
function executable(code: string, allowed: RegExp[]): Exec[] {
  const found: Exec[] = []
  for (const { node, text } of topLevel(code)) {
    if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration' || node.type === 'EmptyStatement')
      continue
    if (node.type.startsWith('Import') || node.type.startsWith('Export')) {
      const declaration = (node as { declaration?: Node | null }).declaration
      if (!declaration || declaration.type === 'FunctionDeclaration' || declaration.type === 'ClassDeclaration')
        continue
    }
    if (node.type === 'VariableDeclaration') {
      if (node.declarations.every(declarator => pure(declarator.init))) continue
      const normalized = normalize(text)
      found.push({ text: normalized, movable: allowed.some(pattern => pattern.test(normalized)) })
      continue
    }
    found.push({ text: normalize(text), movable: false })
  }
  return found
}

/** Every script of a build, keyed by file name (or "page.html <script n>" for an inline one). */
function scriptsOf(dist: string): Map<string, string> {
  const scripts = new Map<string, string>()
  for (const [name, path] of files(dist)) {
    if (name.endsWith('.js')) {
      scripts.set(name, readFileSync(path, 'utf8'))
    } else if (name.endsWith('.html')) {
      for (const [index, source] of page(readFileSync(path, 'utf8')).scripts.entries()) {
        if (source.trim()) scripts.set(`${name} <script ${index + 1}>`, source)
      }
    }
  }
  return scripts
}

/** The allowed reads in `statements`, by copy ("<text>\n#<k>" for the k-th with that text) -> index in `statements`. */
function reads(statements: Exec[]): Map<string, number> {
  const copiesSeen = new Map<string, number>()
  const copies = new Map<string, number>()
  for (const [index, statement] of statements.entries()) {
    if (!statement.movable) continue
    const copyNumber = copiesSeen.get(statement.text) ?? 0
    copiesSeen.set(statement.text, copyNumber + 1)
    copies.set(`${statement.text}\n#${copyNumber}`, index)
  }
  return copies
}
const textOf = (copy: string) => copy.slice(0, copy.lastIndexOf('\n#'))

/** Compares the order of the executed statements of every script; returns how many differ in a way that is not allowed. */
function order(unminA: string, unminB: string, allowed: RegExp[]): number {
  console.log(`\norder: ${unminA} -> ${unminB}`)
  const scriptsA = scriptsOf(unminA)
  const scriptsB = scriptsOf(unminB)
  let bad = 0
  for (const name of new Set([...scriptsA.keys(), ...scriptsB.keys()])) {
    const codeA = scriptsA.get(name)
    const codeB = scriptsB.get(name)
    if (codeA === undefined || codeB === undefined) {
      console.log(`  ${name}: only in ${codeA === undefined ? 'B' : 'A'}`)
      bad++
      continue
    }
    const execA = executable(codeA, allowed)
    const execB = executable(codeB, allowed)
    if (execA.length === execB.length && execA.every((statement, i) => statement.text === execB[i].text)) {
      console.log(`  ${name}: ${execA.length} statements, same order`)
      continue
    }
    // The statements that must keep their order are diffed without the allowed reads, so that a
    // read moving across them is never taken for one of them moving.
    const fixedA = execA.filter(statement => !statement.movable).map(statement => statement.text)
    const fixedB = execB.filter(statement => !statement.movable).map(statement => statement.text)
    const ops = diff(fixedA, fixedB)
    const removed = ops.filter(entry => entry.op === '-').map(entry => entry.left as string)
    const added = ops.filter(entry => entry.op === '+').map(entry => entry.right as string)
    const moved = added.filter(text => removed.includes(text))
    // An allowed read only has to be there as many times on both sides: the k-th copy of it on one
    // side stands for the k-th on the other. It is noted when it now runs on the other side of a
    // statement that both sides have.
    const readsA = reads(execA)
    const readsB = reads(execB)
    const inBoth = (text: string) => fixedA.includes(text) && fixedB.includes(text)
    // the statements both sides have that run before statements[index], sorted: their own order is
    // for the diff above to check
    const sharedBefore = (statements: Exec[], index: number) => {
      const shared = statements.slice(0, index).filter(statement => !statement.movable && inBoth(statement.text))
      return shared
        .map(statement => statement.text)
        .sort()
        .join('\n')
    }
    const noted: string[] = []
    for (const [copy, indexInB] of readsB) {
      const indexInA = readsA.get(copy)
      if (indexInA !== undefined && sharedBefore(execA, indexInA) !== sharedBefore(execB, indexInB)) {
        noted.push(textOf(copy))
      }
    }
    const readsMissingFrom = (reading: Map<string, number>, other: Map<string, number>) =>
      [...reading.keys()].filter(copy => !other.has(copy)).map(textOf)
    const fatal = [
      ...removed.filter(text => !added.includes(text)).map(text => `- ${text}`),
      ...readsMissingFrom(readsA, readsB).map(text => `- ${text}`),
      ...added.filter(text => !removed.includes(text)).map(text => `+ ${text}`),
      ...readsMissingFrom(readsB, readsA).map(text => `+ ${text}`),
      ...moved.map(text => `~ ${text}`),
    ]
    const verdict = fatal.length ? 'DIFFERS' : 'same order'
    const movedCount = moved.length + noted.length
    console.log(`  ${name}: ${verdict} (${movedCount} moved, ${noted.length} of them allowed reads)`)
    for (const text of noted) console.log(`    note: moved ${clip(text)}`)
    for (const text of fatal) console.log(`    ${clip(text)}`)
    bad += fatal.length
  }
  return bad
}

// --- main -----------------------------------------------------------------------------------
/** Prints how two builds differ, file by file; returns the number of files that differ. */
function compare(distA: string, distB: string): number {
  console.log(`diff: ${distA} -> ${distB}`)
  const filesA = files(distA)
  const filesB = files(distB)
  let changes = 0
  for (const name of [...new Set([...filesA.keys(), ...filesB.keys()])].sort()) {
    const pathA = filesA.get(name)
    const pathB = filesB.get(name)
    if (!pathA || !pathB) {
      console.log(`${pathA ? '-' : '+'} ${name}`)
      changes++
      continue
    }
    const bytesA = readFileSync(pathA)
    const bytesB = readFileSync(pathB)
    if (bytesA.equals(bytesB)) continue
    if (!/\.(html|js|css|svg|txt|json)$/.test(name)) {
      console.log(`~ ${name}: binary, ${bytesA.length} -> ${bytesB.length} bytes`)
      changes++
      continue
    }
    const textA = unhash(bytesA.toString('utf8'))
    const textB = unhash(bytesB.toString('utf8'))
    if (textA === textB) {
      console.log(`~ ${name}: only content hashes differ`)
      continue
    }
    console.log(`~ ${name}: ${bytesA.length} -> ${bytesB.length} bytes`)
    changes++
    if (name.endsWith('.html')) {
      const pageA = page(textA)
      const pageB = page(textB)
      report('markup', pageA.tokens, pageB.tokens)
      for (let i = 0; i < Math.max(pageA.styles.length, pageB.styles.length); i++) {
        report(`<style ${i + 1}> rules`, cssRules(pageA.styles[i] ?? ''), cssRules(pageB.styles[i] ?? ''))
      }
      for (let i = 0; i < Math.max(pageA.scripts.length, pageB.scripts.length); i++) {
        report(
          `<script ${i + 1}> statements`,
          jsStatements(pageA.scripts[i] ?? ''),
          jsStatements(pageB.scripts[i] ?? ''),
        )
      }
    } else if (name.endsWith('.js')) {
      report('statements', jsStatements(textA), jsStatements(textB))
    } else if (name.endsWith('.css')) {
      report('rules', cssRules(textA), cssRules(textB))
    } else {
      report('lines', textA.split('\n'), textB.split('\n'))
    }
  }
  if (!changes) console.log('no differences')
  return changes
}

const args = argv.slice(2)

/** Removes `name` and its `valueCount` values from args and returns the values; null when the flag is absent. */
const takeFlag = (name: string, valueCount: number) => {
  const flagIndex = args.indexOf(name)
  if (flagIndex < 0) return null
  const values = args.splice(flagIndex, valueCount + 1).slice(1)
  if (values.length !== valueCount) throw new Error(`${name} takes ${valueCount} argument(s)`)
  return values
}
const orderDirs = takeFlag('--order', 2)
const allowPattern = takeFlag('--allow', 1)
if (args.length !== 2) {
  console.error('usage: node tooling/dist-diff.ts <distA> <distB> [--order <unminA> <unminB>] [--allow <regex>]')
  exit(2)
}
// with --order, the exit code is the order check's: a served step is expected to differ
const changed = compare(args[0], args[1])
if (orderDirs) {
  const allowed = allowPattern ? [...ALLOWED, new RegExp(allowPattern[0])] : ALLOWED
  exit(order(orderDirs[0], orderDirs[1], allowed) ? 1 : 0)
}
exit(changed ? 1 : 0)
