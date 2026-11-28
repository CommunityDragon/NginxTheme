// node bench/compare.ts <git ref> path/to/files.exported.txt...
// Checks that the search index in this tree behaves exactly like the one at <git ref>. For each
// file list it builds both indexes, then compares what they store, what open() makes of it, and
// the results of query(), pathQuery() and path(). Exits 1 on the first file list that differs, 2 if
// it can't run.
// Run it after changing src/search/index/; any ref back to the plain JS core.js works. Because it
// loads the older code by its export names, src/search/index/index.ts must keep exporting builder,
// open, path, query and pathQuery under those names.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import * as current from '../src/search/index/index.ts'
import { QUERIES } from './queries.ts'

/** What compare() needs of a search index module, this tree's or an older one's. */
type SearchIndexModule = Pick<typeof current, 'builder' | 'open' | 'path' | 'query' | 'pathQuery'>

const [ref, ...lists] = process.argv.slice(2)
if (!ref || !lists.length) {
  console.error('usage: node bench/compare.ts <git ref> <files.exported.txt>...')
  process.exit(2)
}

// The theme's src/ at <ref>, extracted to a temporary folder. git reads pathspecs relative to the
// folder it runs in, so it runs at the top of the repository.
const themeFolder = fileURLToPath(new URL('..', import.meta.url))
const git = (...args: string[]) =>
  execFileSync('git', args, {
    cwd: themeFolder,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim()
const repositoryTop = git('rev-parse', '--show-toplevel')
const themePrefix = git('rev-parse', '--show-prefix')
const tempFolder = mkdtempSync(join(tmpdir(), 'raw-compare-'))
let status = 0
try {
  const tarFile = join(tempFolder, 'src.tar')
  execFileSync(
    'git',
    ['archive', `--output=${tarFile}`, `${ref}:${themePrefix}`, 'src', 'package.json'],
    {
      cwd: repositoryTop,
      stdio: ['ignore', 'ignore', 'inherit'],
    },
  )
  execFileSync('tar', ['-xf', tarFile, '-C', tempFolder])
  // The search index's entry module has moved over time; take the first that exists at <ref>.
  const entry = [
    'src/search/index/index.ts',
    'src/search-index/index.ts',
    'src/core.ts',
    'src/core.js',
  ]
    .map(file => join(tempFolder, file))
    .find(file => existsSync(file))
  if (!entry) throw new Error(`no search index at ${ref}`)
  const before = (await import(pathToFileURL(entry).href)) as SearchIndexModule
  console.log(`${ref}: ${entry.slice(tempFolder.length + 1)}`)
  for (const list of lists)
    if (!compare(before, current, list)) {
      status = 1
      break
    }
} catch (error) {
  console.error(`compare: ${(error as Error).message.split('\n')[0]}`)
  status = 2
} finally {
  rmSync(tempFolder, { recursive: true, force: true })
}
process.exit(status)

/** Builds an index with `implementation`, pushing `data` in chunks of `chunkSize` bytes. */
function build(implementation: SearchIndexModule, data: Uint8Array, chunkSize: number) {
  const indexBuilder = implementation.builder()
  for (let offset = 0; offset < data.length; offset += chunkSize)
    indexBuilder.push(data.subarray(offset, offset + chunkSize))
  return indexBuilder.finish()
}

/**
 * The names of the fields that differ between `left` and `right`, or ['(fields)'] when they don't
 * have the same fields.
 */
function diff(left: object, right: object) {
  const leftKeys = Object.keys(left)
  if (!isDeepStrictEqual(leftKeys, Object.keys(right))) return ['(fields)']
  return leftKeys.filter(
    key => !isDeepStrictEqual(left[key as keyof typeof left], right[key as keyof typeof right]),
  )
}

/** Fields that older trees named differently: their name there -> their name here. */
const RENAMED_FIELDS: Record<string, string> = { res: 'paths', err: 'error', gen: 'generation' }

/**
 * `value` (a query result or an opened index) with this tree's field names and without its timing,
 * which differs from run to run.
 */
function comparable(value: object) {
  const fields: Record<string, unknown> = {}
  for (const [name, field] of Object.entries(value))
    if (name !== 'ms' && name !== 'durationMs') fields[RENAMED_FIELDS[name] ?? name] = field
  return fields
}

/**
 * Compares the `older` and `newer` implementations on the file list at `list`, printing a line per
 * check. Returns false at the first check that differs.
 */
function compare(older: SearchIndexModule, newer: SearchIndexModule, list: string) {
  const listName = basename(list)
  const data = new Uint8Array(readFileSync(list))
  // Prints how check `what` went; true when nothing differed.
  const report = (what: string, failures: string[]) => {
    let outcome = ' ok'
    if (failures.length) {
      const shown = failures.slice(0, 5).join('; ')
      const moreCount = failures.length > 5 ? ` (+${failures.length - 5})` : ''
      outcome = ` DIFFERS: ${shown}${moreCount}`
    }
    console.log(`${listName}: ${what}${outcome}`)
    return !failures.length
  }

  // What they store, also when lines are split across chunks at odd places.
  const storedOlder = build(older, data, 1 << 16)
  const storedNewer = build(newer, data, 1 << 16)
  const storedOddChunks = build(newer, data, 4093)
  if (
    !report('stored', diff(storedOlder, storedNewer)) ||
    !report('stored, pushed in 4093-byte chunks', diff(storedNewer, storedOddChunks))
  )
    return false
  const indexOlder = older.open(storedOlder)
  const indexNewer = newer.open(storedNewer)
  if (!report('open()', diff(comparable(indexOlder), comparable(indexNewer)))) return false

  // Query texts for both searches: the bench queries plus edge cases (case, spacing, lone "/" and
  // "*", digits, a non-ASCII letter, empty input).
  const terms = [
    ...new Set(QUERIES.filter(([, , regex]) => !regex).map(([queryText]) => queryText)),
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

  // callCount counts the calls of the current section; differences collects the labels of the calls
  // whose results differ (it stays empty past a section, since a difference ends the comparison).
  let callCount = 0
  const differences: string[] = []
  const check = (label: string, olderResult: object, newerResult: object) => {
    callCount++
    if (!isDeepStrictEqual(comparable(olderResult), comparable(newerResult)))
      differences.push(label)
  }

  for (const [queryText, scope = '', regex = false] of QUERIES)
    check(
      `query(${JSON.stringify(queryText)}, ${JSON.stringify(scope)}, 300, ${regex})`,
      older.query(indexOlder, queryText, scope, 300, regex),
      newer.query(indexNewer, queryText, scope, 300, regex),
    )
  for (const queryText of terms)
    for (const scope of scopes)
      for (const limit of [1, 300, 10000])
        check(
          `query(${JSON.stringify(queryText)}, ${JSON.stringify(scope)}, ${limit})`,
          older.query(indexOlder, queryText, scope, limit),
          newer.query(indexNewer, queryText, scope, limit),
        )
  for (const queryText of regexes)
    for (const scope of scopes.slice(0, 2))
      for (const limit of [300, 50000])
        check(
          `query(${JSON.stringify(queryText)}, ${JSON.stringify(scope)}, ${limit}, true)`,
          older.query(indexOlder, queryText, scope, limit, true),
          newer.query(indexNewer, queryText, scope, limit, true),
        )
  if (!report(`${callCount} query() calls`, differences)) return false

  callCount = 0
  for (const queryText of terms)
    for (const scope of scopes.slice(0, 4))
      for (const limit of [1, 10000])
        check(
          `pathQuery(${JSON.stringify(queryText)}, ${JSON.stringify(scope)}, ${limit})`,
          older.pathQuery(indexOlder, queryText, scope, limit),
          newer.pathQuery(indexNewer, queryText, scope, limit),
        )
  for (const queryText of regexes)
    for (const scope of scopes.slice(0, 2))
      for (const limit of [300, 50000])
        check(
          `pathQuery(${JSON.stringify(queryText)}, ${JSON.stringify(scope)}, ${limit}, true)`,
          older.pathQuery(indexOlder, queryText, scope, limit, true),
          newer.pathQuery(indexNewer, queryText, scope, limit, true),
        )
  if (!report(`${callCount} pathQuery() calls`, differences)) return false

  callCount = 0
  const itemCount = storedOlder.itemParent.length
  // path() of the first 2000 items, then of every 997th, and of the last.
  for (let item = 0; item < itemCount; item += item < 2000 ? 1 : 997) {
    callCount++
    if (older.path(indexOlder, item) !== newer.path(indexNewer, item))
      differences.push(`path(${item})`)
  }
  if (itemCount) {
    callCount++
    if (older.path(indexOlder, itemCount - 1) !== newer.path(indexNewer, itemCount - 1))
      differences.push(`path(${itemCount - 1})`)
  }
  return report(`${callCount} path() calls`, differences)
}
