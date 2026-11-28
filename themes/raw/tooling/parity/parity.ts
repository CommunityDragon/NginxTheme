// npm run parity [-- <ref>]: checks that this tree's build looks and behaves exactly like the
// theme at <ref> (origin/master by default). Both are built and served like `npm run preview`,
// with raw's live listings, and every scenario (scenarios.ts) is opened on both, in Chromium and
// in WebKit. It compares the screenshots pixel by pixel, every element's computed style and what
// the scenario's actions found, and exits with 1 if anything differs.
//
// For a change that should not change how the page looks or behaves (a move, a refactor) but does
// change the built files, so that comparing dist/ byte for byte (CONTRIBUTING.md) can't tell.
// It needs Playwright's browsers once: npx playwright install chromium-headless-shell webkit
// and about 6 GB of memory (WebKit on the long folders takes the most).
//
// ONLY=<regular expression> runs only the scenarios whose name matches, ENGINES=chromium or
// ENGINES=webkit only that engine; WORKERS=<n> (default 2) sets how many run at once. The
// screenshots, their diffs, report.json and the preview servers' logs go to
// node_modules/.parity/report/. A scenario that fails (a timeout, on a busy machine) is tried
// again, up to three times.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { type Browser, chromium, webkit } from 'playwright'
import { build, exportTheme, serve } from './builds.ts'
import { diffPixels, diffStyles, type PixelDiff } from './compare.ts'
import { SCENARIOS } from './scenarios.ts'
import { snapshot } from './snapshot.ts'

const ATTEMPTS = 3

const themeDir = join(dirname(fileURLToPath(import.meta.url)), '../..')
const workDir = join(themeDir, 'node_modules/.parity')
const baseDir = join(workDir, 'base')
const reportDir = join(workDir, 'report')
const ref = process.argv[2] ?? 'origin/master'
const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null
const workers = Number(process.env.WORKERS) || 2
const engines = process.env.ENGINES?.split(',') ?? ['chromium', 'webkit']

interface Result {
  engine: string
  scenario: string
  attempts: number
  pixels?: PixelDiff
  styles?: string[]
  notes?: { before: Record<string, unknown>; after: Record<string, unknown> }
  errors?: { before: string[]; after: string[] }
  failed?: string
}

const sameNotes = (result: Result) =>
  JSON.stringify(result.notes?.before) === JSON.stringify(result.notes?.after)
const sameErrors = (result: Result) =>
  JSON.stringify(result.errors?.before) === JSON.stringify(result.errors?.after)
const isSame = (result: Result) =>
  !result.failed &&
  result.pixels?.differing === 0 &&
  !result.pixels.sizeMismatch &&
  result.styles?.length === 0 &&
  sameNotes(result) &&
  sameErrors(result)

console.log(`Building ${ref} and this tree…`)
const commit = exportTheme(themeDir, ref, baseDir)
build(baseDir)
build(themeDir)

rmSync(reportDir, { recursive: true, force: true })
mkdirSync(reportDir, { recursive: true })
const servers = [
  await serve(baseDir, join(reportDir, 'preview-before.log')),
  await serve(themeDir, join(reportDir, 'preview-after.log')),
]
const [before, after] = servers.map(server => server.origin)

const launchers: Record<string, () => Promise<Browser>> = {
  chromium: () => chromium.launch(),
  webkit: () => webkit.launch(),
}
const browsers: Record<string, Browser> = {}
for (const engine of engines) browsers[engine] = await launchers[engine]()
// the pixel comparison runs in a Chromium page of its own
const comparer = await (await chromium.launch()).newPage()

const scenarios = SCENARIOS.filter(scenario => !only || only.test(scenario.name))
const jobs = engines.flatMap(engine => scenarios.map(scenario => ({ engine, scenario })))
const results: Result[] = []

async function runJob({ engine, scenario }: (typeof jobs)[number]) {
  const file = (build: string) => join(reportDir, `${engine}-${scenario.name}-${build}.png`)
  for (let attempts = 1; ; attempts++) {
    try {
      // one build after the other, so that they don't slow each other down
      const old = await snapshot(browsers[engine], before, scenario, file('before'))
      const now = await snapshot(browsers[engine], after, scenario, file('after'))
      return {
        engine,
        scenario: scenario.name,
        attempts,
        pixels: await diffPixels(comparer, file('before'), file('after'), file('diff')),
        styles: diffStyles(old.styles, now.styles),
        notes: { before: old.notes, after: now.notes },
        errors: { before: old.errors, after: now.errors },
      }
    } catch (error) {
      // a scenario can't pass without both servers: stop the run rather than fail every one left
      const stopped = servers.map(server => server.exited()).find(Boolean)
      if (stopped) throw new Error(stopped)
      const message = error instanceof Error ? error.message.split('\n')[0] : String(error)
      if (!browsers[engine].isConnected()) browsers[engine] = await launchers[engine]()
      if (attempts === ATTEMPTS)
        return { engine, scenario: scenario.name, attempts, failed: message }
      console.log(`${engine.padEnd(8)} ${scenario.name.padEnd(24)} attempt ${attempts}: ${message}`)
    }
  }
}

/** One line per result: what differs, if anything. */
function describe(result: Result) {
  if (result.failed) return `FAILED: ${result.failed}`
  const pixels = result.pixels as PixelDiff
  const parts = [
    pixels.sizeMismatch
      ? 'screenshot size differs'
      : pixels.differing
        ? `${pixels.differing} px differ`
        : 'same pixels',
    result.styles?.length ? `${result.styles.length} styles differ` : 'same styles',
  ]
  if (!sameNotes(result)) parts.push('actions differ')
  if (!sameErrors(result)) parts.push('errors differ')
  return parts.join(', ')
}

await Promise.all(
  Array.from({ length: workers }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const result: Result = await runJob(job)
      results.push(result)
      writeFileSync(join(reportDir, 'report.json'), JSON.stringify(results, null, 2))
      console.log(`${result.engine.padEnd(8)} ${result.scenario.padEnd(24)} ${describe(result)}`)
      for (const line of result.styles ?? []) console.log(`    ${line.slice(0, 300)}`)
    }
  }),
)

for (const server of servers) server.stop()
for (const browser of [...Object.values(browsers), comparer.context().browser()])
  await browser?.close()

const differing = results.filter(result => !isSame(result))
console.log(
  `\n${results.length - differing.length} of ${results.length} the same as ${ref} (${commit}).` +
    ` Screenshots and report.json: ${relative(process.cwd(), reportDir)}/`,
)
process.exit(differing.length ? 1 : 0)
