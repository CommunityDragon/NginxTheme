// Builds dist/, the contents of raw's /.theme/ folder:
//   nginx-before.html, nginx-after.html  fancyindex header/footer, CSS + page JS inlined
//   r/search.js, r/worker.js             loaded on first search
//   r/hero.avif, r/logo.webp, r/inter.woff2, r/og.jpg (link preview), r/touch.png (copied from assets/)
// Everything under r/ is referenced with ?v=<hash>, so it can be cached forever.
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import * as esbuild from 'esbuild'

const src = f => readFileSync(new URL(`src/${f}`, import.meta.url), 'utf8')
const out = new URL('dist/', import.meta.url)
const target = ['chrome100', 'firefox100', 'safari15']

export async function build({ quiet = false } = {}) {
  const hash = createHash('sha1')
  for (const dir of ['src', 'assets'])
    for (const f of readdirSync(new URL(`${dir}/`, import.meta.url)).sort()) hash.update(readFileSync(new URL(`${dir}/${f}`, import.meta.url)))
  hash.update(readFileSync(new URL('build.mjs', import.meta.url)))
  const v = hash.digest('hex').slice(0, 8)

  const css = async f => (await esbuild.transform(src(f), { loader: 'css', minify: true, target })).code.trim().replaceAll('{{v}}', v)
  const js = async (entry, format, define = {}) => {
    const r = await esbuild.build({
      entryPoints: [new URL(`src/${entry}`, import.meta.url).pathname],
      bundle: true,
      minify: true,
      format,
      target,
      write: false,
      legalComments: 'none',
      external: ['/.theme/*'],
      define: { __V__: JSON.stringify(v), ...define },
    })
    return r.outputFiles[0].text.trim()
  }

  const [style, searchCss, head, page, worker] = await Promise.all([
    css('style.css'),
    css('search.css'),
    js('head.js', 'iife'),
    js('page.js', 'iife'),
    js('worker.js', 'iife'),
  ])
  const searchJs = await js('search.js', 'esm', { __SEARCH_CSS__: JSON.stringify(searchCss) })

  // Collapse the whitespace between tags; fancyindex appends the path right after "<h1>".
  const html = (f, parts) =>
    src(f)
      .replace(/>\s*\n\s*</g, '><')
      .replace(/\{\{(\w+)\}\}/g, (_, k) => {
        const s = parts[k]
        if (s === undefined) throw new Error(`${f}: no value for {{${k}}}`)
        if (/<\/script/i.test(s)) throw new Error(`${f}: inlined ${k} contains </script`)
        return s
      })
      .trim()

  rmSync(out, { recursive: true, force: true })
  mkdirSync(new URL('r/', out), { recursive: true })
  const files = {
    'nginx-before.html': html('nginx-before.html', { head, css: style, v }),
    'nginx-after.html': html('nginx-after.html', { js: page, v }),
    'r/search.js': searchJs,
    'r/worker.js': worker,
  }
  for (const [f, s] of Object.entries(files)) writeFileSync(new URL(f, out), s)
  cpSync(new URL('assets/', import.meta.url), new URL('r/', out), { recursive: true })

  if (!quiet) {
    const kb = n => `${(n / 1024).toFixed(1).padStart(6)} KB`
    console.log(`v=${v}                      raw      gzip    brotli`)
    for (const f of [...Object.keys(files), ...readdirSync(new URL('assets/', import.meta.url)).map(f => `r/${f}`)]) {
      const b = readFileSync(new URL(f, out))
      const text = !/\.(avif|webp|woff2|jpg|png)$/.test(f)
      console.log(`  ${f.padEnd(20)} ${kb(b.length)}${text ? ` ${kb(gzipSync(b, { level: 9 }).length)} ${kb(brotliCompressSync(b).length)}` : ''}`)
    }
    const page = Buffer.from(files['nginx-before.html'] + files['nginx-after.html'])
    console.log(`  per listing (head+foot, brotli): ${kb(brotliCompressSync(page).length)}`)
  }
  return v
}

if (import.meta.url === `file://${process.argv[1]}`) await build()
