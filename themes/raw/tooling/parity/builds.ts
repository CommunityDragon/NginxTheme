// The two builds `npm run parity` compares: this tree's, and that of the theme at a git ref, which
// is exported (git archive) under node_modules/.parity/ so that it finds the same packages. Each is
// built with `vite build` and served with `vite preview`, as `npm run preview` does.
import { type ChildProcess, execFileSync, spawn } from 'node:child_process'
import { mkdirSync, openSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { join } from 'node:path'

const viteBin = join(createRequire(import.meta.url).resolve('vite/package.json'), '../bin/vite.js')

/** Exports the theme as it is at `ref` to `directory` and returns the commit's short hash. */
export function exportTheme(themeDir: string, ref: string, directory: string) {
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: themeDir, maxBuffer: 1 << 30 })
  const commit = git('rev-parse', '--short', `${ref}^{commit}`).toString().trim()
  // the theme's folder in the repository, such as themes/raw/
  const prefix = git('rev-parse', '--show-prefix').toString().trim()
  // from the repository's root: in a folder, git archive would only take that folder of the tree
  const root = git('rev-parse', '--show-toplevel').toString().trim()
  rmSync(directory, { recursive: true, force: true })
  mkdirSync(directory, { recursive: true })
  execFileSync('tar', ['-x', '-C', directory], {
    input: git('-C', root, 'archive', '--format=tar', `${commit}:${prefix}`),
  })
  return commit
}

/** Runs `vite build` in `directory`. */
export function build(directory: string) {
  execFileSync(process.execPath, [viteBin, 'build', '--logLevel', 'warn'], {
    cwd: directory,
    stdio: 'inherit',
  })
}

/** A port nothing listens on. */
const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer()
    server.on('error', reject)
    server.listen(0, () => {
      const address = server.address()
      server.close(() =>
        typeof address === 'object' && address ? resolve(address.port) : reject(),
      )
    })
  })

export interface Preview {
  origin: string
  /** why the server stopped, if it has */
  exited: () => string | null
  stop: () => void
}

/**
 * Starts `vite preview` in `directory`, with its output in `logFile`, and waits until it answers a
 * folder URL.
 */
export async function serve(directory: string, logFile: string): Promise<Preview> {
  const port = await freePort()
  const log = openSync(logFile, 'w')
  const server: ChildProcess = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(port), '--strictPort'],
    { cwd: directory, stdio: ['ignore', log, log] },
  )
  const exited = () =>
    server.exitCode !== null || server.signalCode !== null
      ? `vite preview in ${directory} exited (${server.signalCode ?? server.exitCode}), see ${logFile}`
      : null
  const stop = () => {
    if (server.exitCode === null) server.kill()
  }
  process.on('exit', stop)
  const origin = `http://localhost:${port}`
  for (let tries = 0; tries < 120; tries++) {
    if (exited()) break
    const response = await fetch(`${origin}/latest/`).catch(() => null)
    if (response?.ok) return { origin, exited, stop }
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  stop()
  throw new Error(`vite preview in ${directory} did not answer ${origin}/latest/`)
}
