// <script data-inline="src/x.js"></script> in an HTML entry becomes <script>…</script> holding that
// file, minified to a classic IIFE. For code that has to run before first paint, so it can't wait
// for a module to load. The file can't import anything, as nothing is bundled into it.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { type Plugin, transformWithEsbuild } from 'vite'

const TAG = /<script data-inline="([^"]+)"><\/script>/g

export function inlineScript({ target }: { target: string[] }): Plugin {
  let root = ''
  const files = new Set<string>()

  const compile = async (name: string) => {
    const file = resolve(root, name)
    files.add(file)
    const src = readFileSync(file, 'utf8')
    if (/^\s*(import|export)\b/m.test(src)) throw new Error(`${name}: an inlined script can't import or export`)
    const { code } = await transformWithEsbuild(src, file, {
      minify: true,
      format: 'iife',
      target,
      legalComments: 'none',
      charset: 'ascii',
      // no "use strict" from the project's tsconfig: the inlined script was never strict
      tsconfigRaw: { compilerOptions: { alwaysStrict: false } },
    })
    const js = code.trim()
    if (/<\/script/i.test(js)) throw new Error(`${name}: the minified code contains </script`)
    if (!/^[\x20-\x7e\t\n]*$/.test(js)) throw new Error(`${name}: the minified code is not plain ASCII`)
    return js
  }

  return {
    name: 'inline-script',
    configResolved(config) {
      root = config.root
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html) {
        const names = [...html.matchAll(TAG)].map(m => m[1])
        const code = await Promise.all(names.map(compile))
        let i = 0
        return html.replace(TAG, () => `<script>${code[i++]}</script>`)
      },
    },
    // a build in watch mode rebuilds when an inlined file changes
    buildEnd() {
      for (const f of files) this.addWatchFile(f)
    },
    // the dev server reloads the page, as nothing else picks the file up
    handleHotUpdate({ file, server }) {
      if (!files.has(file)) return
      server.ws.send({ type: 'full-reload' })
      return []
    },
  }
}
