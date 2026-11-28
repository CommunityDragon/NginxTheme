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

const HASH = /\b([\w-]+)\.[\w-]{8}\.(js|css|avif|webp|png|jpe?g|svg|ico|woff2?)\b/g
const ALLOWED = [
  /\blocation\.pathname\b/,
  /\bdocument\.documentElement\b/,
  /\$\(\s*["']#nav["']\s*\)/,
  /\bmatchMedia\(/,
  /\bDate\.now\(\)/,
  /\bnew Date\(\)/,
  /\b(local|session)Storage\.getItem\(/,
]

const unhash = (s: string) => s.replace(HASH, '$1.H.$2')

function files(root: string): Map<string, string> {
  const out = new Map<string, string>()
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name)
      if (statSync(p).isDirectory()) walk(p)
      else out.set(unhash(relative(root, p)), p)
    }
  }
  walk(root)
  return out
}

// --- sequence diff -------------------------------------------------------------------------
type Op = { op: '=' | '-' | '+'; a?: string; b?: string }

function diff(a: string[], b: string[]): Op[] {
  let pre = 0
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++
  let suf = 0
  while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++
  const A = a.slice(pre, a.length - suf)
  const B = b.slice(pre, b.length - suf)
  const n = A.length
  const m = B.length
  const w = m + 1
  const L = new Uint32Array((n + 1) * w)
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      L[i * w + j] = A[i] === B[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1])
  const ops: Op[] = a.slice(0, pre).map(s => ({ op: '=', a: s, b: s }))
  let i = 0
  let j = 0
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) ops.push({ op: '=', a: A[i++], b: B[j++] })
    else if (i < n && (j === m || L[(i + 1) * w + j] >= L[i * w + j + 1])) ops.push({ op: '-', a: A[i++] })
    else ops.push({ op: '+', b: B[j++] })
  }
  for (const s of a.slice(a.length - suf)) ops.push({ op: '=', a: s, b: s })
  return ops
}

const clip = (s: string, n = 160) => {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

function report(label: string, a: string[], b: string[], limit = 40): number {
  const changed = diff(a, b).filter(o => o.op !== '=')
  if (!changed.length) return 0
  console.log(
    `  ${label}: ${changed.filter(o => o.op === '-').length} removed, ${changed.filter(o => o.op === '+').length} added`,
  )
  const shown = changed.slice(0, limit)
  for (let k = 0; k < shown.length; k++) {
    const o = shown[k]
    const next = shown[k + 1]
    // a statement or rule that changed in place: show where
    if (o.op === '-' && next?.op === '+' && o.a && next.b) {
      console.log(`    ~ ${change(o.a, next.b)}`)
      k++
    } else console.log(`    ${o.op} ${clip((o.op === '-' ? o.a : o.b) ?? '')}`)
  }
  if (changed.length > limit) console.log(`    … ${changed.length - limit} more`)
  return changed.length
}

// "…context[old]context…" -> "[new]" around the first and last differing characters
function change(a: string, b: string, ctx = 40): string {
  let p = 0
  while (p < a.length && p < b.length && a[p] === b[p]) p++
  let q = 0
  while (q < a.length - p && q < b.length - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++
  const head = a.slice(Math.max(0, p - ctx), p)
  const tail = a.slice(a.length - q, a.length - q + ctx)
  return clip(`…${head}[${a.slice(p, a.length - q)}]${tail}… -> [${b.slice(p, b.length - q)}]`, 240)
}

// --- HTML, CSS and JS splitting ------------------------------------------------------------
type Page = { tokens: string[]; styles: string[]; scripts: string[] }

function page(html: string): Page {
  const styles: string[] = []
  const scripts: string[] = []
  const masked = html.replace(
    /<(style|script)\b([^>]*)>([\s\S]*?)<\/\1>/gi,
    (_, tag: string, attrs: string, body: string) => {
      ;(tag.toLowerCase() === 'style' ? styles : scripts).push(body)
      return body.trim() ? `<${tag}${attrs}>{${tag} ${tag === 'style' ? styles.length : scripts.length}}</${tag}>` : _
    },
  )
  const tokens = masked.split(/(<[^>]*>)/).filter(t => t.trim())
  return { tokens, styles, scripts }
}

// top-level CSS blocks: "sel{…}", "@media …{…}", "@import …;"
function cssRules(css: string): string[] {
  const out: string[] = []
  let depth = 0
  let start = 0
  let quote = ''
  for (let i = 0; i < css.length; i++) {
    const c = css[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = ''
    } else if (c === '"' || c === "'") quote = c
    else if (c === '/' && css[i + 1] === '*') i = css.indexOf('*/', i + 2) + 1 || css.length
    else if (c === '{') depth++
    else if ((c === '}' && --depth === 0) || (c === ';' && depth === 0)) {
      out.push(css.slice(start, i + 1).trim())
      start = i + 1
    }
  }
  const rest = css.slice(start).trim()
  if (rest) out.push(rest)
  return out.filter(Boolean)
}

type Stmt = { text: string; node: Node }

const parse = (code: string): Program => parseAst(code) as unknown as Program

// The statements a script runs at its top level; looks through a single IIFE wrapper.
function topLevel(code: string): Stmt[] {
  const prog = parse(code)
  let body: Node[] = prog.body
  const only = body.length === 1 ? body[0] : null
  if (only?.type === 'ExpressionStatement') {
    let e = only.expression
    if (e.type === 'UnaryExpression') e = e.argument
    if (e.type === 'CallExpression' && !e.arguments.length) {
      const f = e.callee
      if ((f.type === 'ArrowFunctionExpression' || f.type === 'FunctionExpression') && f.body.type === 'BlockStatement')
        body = f.body.body
    }
  }
  return body.map(node => {
    const { start, end } = node as Node & { start: number; end: number }
    return { node, text: code.slice(start, end) }
  })
}

function jsStatements(code: string): string[] {
  try {
    return topLevel(code).map(s => s.text)
  } catch (e) {
    return [`<unparsable: ${(e as Error).message}>`, ...code.split('\n')]
  }
}

// --- the movable / executable split for --order -----------------------------------------------
const PURE_NEW = new Set([
  ...['Map', 'Set', 'WeakMap', 'WeakSet', 'RegExp', 'Array', 'Object', 'Intl.Collator', 'TextDecoder', 'TextEncoder'],
  ...['Uint8Array', 'Uint16Array', 'Uint32Array', 'Int32Array', 'Float64Array'],
])

function pure(n: Node | null | undefined): boolean {
  if (!n) return true
  switch (n.type) {
    case 'Literal':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
    case 'ClassExpression':
    case 'Identifier':
      return true
    case 'TemplateLiteral':
      return n.expressions.every(pure)
    case 'ArrayExpression':
      return n.elements.every(e => !e || (e.type !== 'SpreadElement' && pure(e)))
    case 'ObjectExpression':
      return n.properties.every(
        p => p.type === 'Property' && (!p.computed || pure(p.key as Node)) && pure(p.value as Node),
      )
    case 'UnaryExpression':
      return n.operator !== 'delete' && pure(n.argument)
    case 'BinaryExpression':
    case 'LogicalExpression':
      return pure(n.left as Node) && pure(n.right)
    case 'ConditionalExpression':
      return pure(n.test) && pure(n.consequent) && pure(n.alternate)
    case 'NewExpression': {
      const c = n.callee
      const name =
        c.type === 'Identifier'
          ? c.name
          : c.type === 'MemberExpression' && c.object.type === 'Identifier' && c.property.type === 'Identifier'
            ? `${c.object.name}.${c.property.name}`
            : ''
      return PURE_NEW.has(name) && n.arguments.every(a => a.type !== 'SpreadElement' && pure(a))
    }
    default:
      return false
  }
}

// Rollup renames a binding that clashes with another module's as name$1, name$2, …
const normalize = (s: string) =>
  unhash(s)
    .replace(/\$\d+\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()

type Exec = { text: string; movable: boolean }

function executable(code: string, allowed: RegExp[]): Exec[] {
  const out: Exec[] = []
  for (const { node, text } of topLevel(code)) {
    if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration' || node.type === 'EmptyStatement')
      continue
    if (node.type.startsWith('Import') || node.type.startsWith('Export')) {
      const decl = (node as { declaration?: Node | null }).declaration
      if (!decl || decl.type === 'FunctionDeclaration' || decl.type === 'ClassDeclaration') continue
    }
    if (node.type === 'VariableDeclaration') {
      if (node.declarations.every(d => pure(d.init))) continue
      const t = normalize(text)
      out.push({ text: t, movable: allowed.some(r => r.test(t)) })
      continue
    }
    out.push({ text: normalize(text), movable: false })
  }
  return out
}

function scriptsOf(dist: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const [name, p] of files(dist)) {
    if (name.endsWith('.js')) out.set(name, readFileSync(p, 'utf8'))
    else if (name.endsWith('.html'))
      for (const [i, s] of page(readFileSync(p, 'utf8')).scripts.entries())
        if (s.trim()) out.set(`${name} <script ${i + 1}>`, s)
  }
  return out
}

/** The allowed reads in l, by copy ("<text>\n#<k>" for the k-th with that text) -> index in l. */
function reads(l: Exec[]): Map<string, number> {
  const seen = new Map<string, number>()
  const out = new Map<string, number>()
  for (const [i, e] of l.entries()) {
    if (!e.movable) continue
    const k = seen.get(e.text) ?? 0
    seen.set(e.text, k + 1)
    out.set(`${e.text}\n#${k}`, i)
  }
  return out
}
const textOf = (copy: string) => copy.slice(0, copy.lastIndexOf('\n#'))

function order(unminA: string, unminB: string, allowed: RegExp[]): number {
  console.log(`\norder: ${unminA} -> ${unminB}`)
  const A = scriptsOf(unminA)
  const B = scriptsOf(unminB)
  let bad = 0
  for (const name of new Set([...A.keys(), ...B.keys()])) {
    const a = A.get(name)
    const b = B.get(name)
    if (a === undefined || b === undefined) {
      console.log(`  ${name}: only in ${a === undefined ? 'B' : 'A'}`)
      bad++
      continue
    }
    const ea = executable(a, allowed)
    const eb = executable(b, allowed)
    if (ea.length === eb.length && ea.every((e, i) => e.text === eb[i].text)) {
      console.log(`  ${name}: ${ea.length} statements, same order`)
      continue
    }
    // The statements that must keep their order are diffed without the allowed reads, so that a
    // read moving across them is never taken for one of them moving.
    const fixedA = ea.filter(e => !e.movable).map(e => e.text)
    const fixedB = eb.filter(e => !e.movable).map(e => e.text)
    const ops = diff(fixedA, fixedB)
    const removed = ops.filter(o => o.op === '-').map(o => o.a as string)
    const added = ops.filter(o => o.op === '+').map(o => o.b as string)
    const moved = added.filter(t => removed.includes(t))
    // An allowed read only has to be there as many times on both sides: the k-th copy of it on one
    // side stands for the k-th on the other. It is noted when it now runs on the other side of a
    // statement that both sides have.
    const readsA = reads(ea)
    const readsB = reads(eb)
    const both = (t: string) => fixedA.includes(t) && fixedB.includes(t)
    // the statements both sides have that run before l[i], sorted: their own order is for the
    // diff above to check
    const ahead = (l: Exec[], i: number) => {
      const shared = l.slice(0, i).filter(e => !e.movable && both(e.text))
      return shared
        .map(e => e.text)
        .sort()
        .join('\n')
    }
    const noted: string[] = []
    for (const [copy, i] of readsB) {
      const was = readsA.get(copy)
      if (was !== undefined && ahead(ea, was) !== ahead(eb, i)) noted.push(textOf(copy))
    }
    const only = (x: Map<string, number>, y: Map<string, number>) => [...x.keys()].filter(c => !y.has(c)).map(textOf)
    const fatal = [
      ...removed.filter(t => !added.includes(t)).map(t => `- ${t}`),
      ...only(readsA, readsB).map(t => `- ${t}`),
      ...added.filter(t => !removed.includes(t)).map(t => `+ ${t}`),
      ...only(readsB, readsA).map(t => `+ ${t}`),
      ...moved.map(t => `~ ${t}`),
    ]
    console.log(
      `  ${name}: ${fatal.length ? 'DIFFERS' : 'same order'} (${moved.length + noted.length} moved, ${noted.length} of them allowed reads)`,
    )
    for (const t of noted) console.log(`    note: moved ${clip(t)}`)
    for (const t of fatal) console.log(`    ${clip(t)}`)
    bad += fatal.length
  }
  return bad
}

// --- main -----------------------------------------------------------------------------------
function compare(distA: string, distB: string): number {
  console.log(`diff: ${distA} -> ${distB}`)
  const A = files(distA)
  const B = files(distB)
  let changes = 0
  for (const name of [...new Set([...A.keys(), ...B.keys()])].sort()) {
    const pa = A.get(name)
    const pb = B.get(name)
    if (!pa || !pb) {
      console.log(`${pa ? '-' : '+'} ${name}`)
      changes++
      continue
    }
    const ba = readFileSync(pa)
    const bb = readFileSync(pb)
    if (ba.equals(bb)) continue
    if (!/\.(html|js|css|svg|txt|json)$/.test(name)) {
      console.log(`~ ${name}: binary, ${ba.length} -> ${bb.length} bytes`)
      changes++
      continue
    }
    const ta = unhash(ba.toString('utf8'))
    const tb = unhash(bb.toString('utf8'))
    if (ta === tb) {
      console.log(`~ ${name}: only content hashes differ`)
      continue
    }
    console.log(`~ ${name}: ${ba.length} -> ${bb.length} bytes`)
    changes++
    if (name.endsWith('.html')) {
      const a = page(ta)
      const b = page(tb)
      report('markup', a.tokens, b.tokens)
      for (let i = 0; i < Math.max(a.styles.length, b.styles.length); i++)
        report(`<style ${i + 1}> rules`, cssRules(a.styles[i] ?? ''), cssRules(b.styles[i] ?? ''))
      for (let i = 0; i < Math.max(a.scripts.length, b.scripts.length); i++)
        report(`<script ${i + 1}> statements`, jsStatements(a.scripts[i] ?? ''), jsStatements(b.scripts[i] ?? ''))
    } else if (name.endsWith('.js')) report('statements', jsStatements(ta), jsStatements(tb))
    else if (name.endsWith('.css')) report('rules', cssRules(ta), cssRules(tb))
    else report('lines', ta.split('\n'), tb.split('\n'))
  }
  if (!changes) console.log('no differences')
  return changes
}

const args = argv.slice(2)
const flag = (name: string, n: number) => {
  const i = args.indexOf(name)
  if (i < 0) return null
  const v = args.splice(i, n + 1).slice(1)
  if (v.length !== n) throw new Error(`${name} takes ${n} argument(s)`)
  return v
}
const ord = flag('--order', 2)
const allow = flag('--allow', 1)
if (args.length !== 2) {
  console.error('usage: node tooling/dist-diff.ts <distA> <distB> [--order <unminA> <unminB>] [--allow <regex>]')
  exit(2)
}
// with --order, the exit code is the order check's: a served step is expected to differ
const changed = compare(args[0], args[1])
exit((ord ? order(ord[0], ord[1], allow ? [...ALLOWED, new RegExp(allow[0])] : ALLOWED) : changed) ? 1 : 0)
