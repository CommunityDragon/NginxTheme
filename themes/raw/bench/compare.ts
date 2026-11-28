// node bench/compare.ts <git ref> path/to/files.exported.txt...
// Checks that the search index in this tree behaves exactly like the one at <git ref>. For each
// file list it builds both indexes, then compares what they store, what open() makes of it, and
// the results of query(), pathQuery() and path(). Exits 1 on the first file list that differs, 2 if
// it can't run.
// Run it after changing src/search-index/; any ref back to the plain JS core.js works.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import * as current from '../src/search-index/index.ts'
import { QUERIES } from './queries.ts'

type Impl = Pick<typeof current, 'builder' | 'open' | 'path' | 'query' | 'pathQuery'>

const [ref, ...lists] = process.argv.slice(2)
if (!ref || !lists.length) {
  console.error('usage: node bench/compare.ts <git ref> <files.exported.txt>...')
  process.exit(2)
}

// The theme's src/ at <ref>, extracted to a temporary folder. git reads pathspecs relative to the
// folder it runs in, so it runs at the top of the repository.
const theme = fileURLToPath(new URL('..', import.meta.url))
const git = (...args: string[]) =>
  execFileSync('git', args, {
    cwd: theme,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim()
const top = git('rev-parse', '--show-toplevel')
const prefix = git('rev-parse', '--show-prefix')
const tmp = mkdtempSync(join(tmpdir(), 'raw-compare-'))
let status = 0
try {
  const tar = join(tmp, 'src.tar')
  execFileSync('git', ['archive', `--output=${tar}`, `${ref}:${prefix}`, 'src', 'package.json'], {
    cwd: top,
    stdio: ['ignore', 'ignore', 'inherit'],
  })
  execFileSync('tar', ['-xf', tar, '-C', tmp])
  const entry = ['src/search-index/index.ts', 'src/core.ts', 'src/core.js']
    .map(f => join(tmp, f))
    .find(f => existsSync(f))
  if (!entry) throw new Error(`no search index at ${ref}`)
  const before = (await import(pathToFileURL(entry).href)) as Impl
  console.log(`${ref}: ${entry.slice(tmp.length + 1)}`)
  for (const list of lists)
    if (!compare(before, current, list)) {
      status = 1
      break
    }
} catch (e) {
  console.error(`compare: ${(e as Error).message.split('\n')[0]}`)
  status = 2
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
process.exit(status)

function build(impl: Impl, data: Uint8Array, chunk: number) {
  const b = impl.builder()
  for (let s = 0; s < data.length; s += chunk) b.push(data.subarray(s, s + chunk))
  return b.finish()
}

/** The fields of a and b that differ ('' when they have different fields). */
function diff(a: object, b: object) {
  const ka = Object.keys(a)
  if (!isDeepStrictEqual(ka, Object.keys(b))) return ['(fields)']
  return ka.filter(k => !isDeepStrictEqual(a[k as keyof typeof a], b[k as keyof typeof b]))
}

/** A result without its timing. */
function noMs<T extends { ms: number }>(r: T) {
  return { ...r, ms: 0 }
}

function compare(a: Impl, b: Impl, list: string) {
  const name = basename(list)
  const data = new Uint8Array(readFileSync(list))
  const report = (what: string, bad: string[]) => {
    console.log(
      `${name}: ${what}${bad.length ? ` DIFFERS: ${bad.slice(0, 5).join('; ')}${bad.length > 5 ? ` (+${bad.length - 5})` : ''}` : ' ok'}`,
    )
    return !bad.length
  }

  // what they store, also when lines are split across chunks at odd places
  const sa = build(a, data, 1 << 16)
  const sb = build(b, data, 1 << 16)
  const sOdd = build(b, data, 4093)
  if (
    !report('stored', diff(sa, sb)) ||
    !report('stored, pushed in 4093-byte chunks', diff(sb, sOdd))
  )
    return false
  const ia = a.open(sa)
  const ib = b.open(sb)
  if (!report('open()', diff(ia, ib))) return false

  const terms = [
    ...new Set(QUERIES.filter(([, , re]) => !re).map(([q]) => q)),
    'AHRI',
    '  ahri  ',
    'ahri  skins',
    'ahri_',
    '.png',
    'png.',
    '0',
    '1',
    '/',
    '//',
    '*',
    '**',
    '*.',
    'a*b',
    'ahri/skins/',
    '/ahri',
    'characters/ahri/skins/base',
    'game',
    'assets/characters',
    'ä',
    '',
    ' ',
  ]
  const regexes = ['\\.bin$', 'ahri.*splash', '^game/assets/characters/ahri/', '[', '']
  const scopes = [
    '',
    '/game/assets/characters',
    '/game/assets/characters/ahri',
    '/nope',
    '/game/assets/characters/',
  ]

  let n = 0
  const bad: string[] = []
  const check = (label: string, ra: { ms: number }, rb: { ms: number }) => {
    n++
    if (!isDeepStrictEqual(noMs(ra), noMs(rb))) bad.push(label)
  }

  for (const [q, scope = '', re = false] of QUERIES)
    check(
      `query(${JSON.stringify(q)}, ${JSON.stringify(scope)}, 300, ${re})`,
      a.query(ia, q, scope, 300, re),
      b.query(ib, q, scope, 300, re),
    )
  for (const q of terms)
    for (const scope of scopes)
      for (const limit of [1, 300, 10000])
        check(
          `query(${JSON.stringify(q)}, ${JSON.stringify(scope)}, ${limit})`,
          a.query(ia, q, scope, limit),
          b.query(ib, q, scope, limit),
        )
  for (const q of regexes)
    for (const scope of scopes.slice(0, 2))
      for (const limit of [300, 50000])
        check(
          `query(${JSON.stringify(q)}, ${JSON.stringify(scope)}, ${limit}, true)`,
          a.query(ia, q, scope, limit, true),
          b.query(ib, q, scope, limit, true),
        )
  if (!report(`${n} query() calls`, bad)) return false

  n = 0
  for (const q of terms)
    for (const scope of scopes.slice(0, 4))
      for (const limit of [1, 10000])
        check(
          `pathQuery(${JSON.stringify(q)}, ${JSON.stringify(scope)}, ${limit})`,
          a.pathQuery(ia, q, scope, limit),
          b.pathQuery(ib, q, scope, limit),
        )
  for (const q of regexes)
    for (const scope of scopes.slice(0, 2))
      for (const limit of [300, 50000])
        check(
          `pathQuery(${JSON.stringify(q)}, ${JSON.stringify(scope)}, ${limit}, true)`,
          a.pathQuery(ia, q, scope, limit, true),
          b.pathQuery(ib, q, scope, limit, true),
        )
  if (!report(`${n} pathQuery() calls`, bad)) return false

  n = 0
  const items = sa.itemParent.length
  for (let i = 0; i < items; i += i < 2000 ? 1 : 997) {
    n++
    if (a.path(ia, i) !== b.path(ib, i)) bad.push(`path(${i})`)
  }
  if (items) {
    n++
    if (a.path(ia, items - 1) !== b.path(ib, items - 1)) bad.push(`path(${items - 1})`)
  }
  return report(`${n} path() calls`, bad)
}
