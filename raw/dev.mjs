// Dev server: behaves like raw's nginx, with your local theme.
//
//   npm run dev  ->  http://localhost:8080
//
// Folder URLs are rendered the way nginx fancyindex renders them (same table
// markup, same ?C=&O= sorting), using the real listing from raw's /json/ API,
// wrapped in dist/nginx-before.html + dist/nginx-after.html. /.theme/r/* is
// served from dist/. Everything else (files, /t/ thumbnails, /json/, search
// indexes) is proxied to raw. Vite rebuilds dist/ on every change to src/ or
// assets/, and open pages reload.
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { request } from 'node:https'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const RAW = process.env.RAW || 'https://raw.communitydragon.org'
const PORT = +process.env.PORT || 8080
const dist = new URL('dist/', import.meta.url)

const clients = new Set()
// Rebuilds overwrite dist/ in place instead of emptying it first, so a page requested mid-rebuild
// still finds its header and footer. Old hashed files under r/ stay until the next `npm run build`.
const watcher = await build({
  root: fileURLToPath(new URL('.', import.meta.url)),
  logLevel: 'warn',
  build: { watch: {}, emptyOutDir: false },
})
let first = true
await new Promise((resolve, reject) =>
  watcher.on('event', e => {
    if (e.code === 'BUNDLE_END') e.result.close()
    if (e.code === 'ERROR') {
      e.result?.close() // Vite has printed the error; keep serving the last good build
      if (first) reject(e.error)
      return
    }
    if (e.code !== 'END') return
    if (first) return (first = false), resolve()
    console.log('rebuilt')
    for (const c of clients) c.write('data: reload\n\n')
  }),
)

// --- fancyindex ---------------------------------------------------------------
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const p2 = n => String(n).padStart(2, '0')
const date = s => {
  const d = new Date(s)
  return `${d.getUTCFullYear()}-${MON[d.getUTCMonth()]}-${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`
}
const size = n => {
  const u = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  let i = 0
  while (n >= 1024 && i < u.length - 1) (n /= 1024), i++
  return i ? `${n.toFixed(1)} ${u[i]}` : `${n} B`
}
const html = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const TH =
  '<table id="list"><thead><tr><th style="width:55%"><a href="?C=N&amp;O=A">File Name</a>&nbsp;<a href="?C=N&amp;O=D">&nbsp;&darr;&nbsp;</a></th><th style="width:20%"><a href="?C=S&amp;O=A">File Size</a>&nbsp;<a href="?C=S&amp;O=D">&nbsp;&darr;&nbsp;</a></th><th style="width:25%"><a href="?C=M&amp;O=A">Date</a>&nbsp;<a href="?C=M&amp;O=D">&nbsp;&darr;&nbsp;</a></th></tr></thead>\n<tbody>'

function table(path, entries, q) {
  const C = q.get('C') || 'N'
  const desc = q.get('O') === 'D'
  const key = { N: e => e.name, S: e => e.size ?? 0, M: e => Date.parse(e.mtime) }[C] || (e => e.name)
  entries.sort((a, b) => {
    const d = (b.type === 'directory') - (a.type === 'directory') // directories first
    if (d) return d
    const x = key(a)
    const y = key(b)
    return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1)
  })
  // fancyindex carries the sort order into folder links.
  const keep = q.has('C') ? html(`?C=${C}&O=${desc ? 'D' : 'A'}`) : ''
  let s = `${html(path)}</h1>\n${TH}`
  if (path !== '/') s += `<tr><td class="link"><a href="../${keep}">Parent directory/</a></td><td class="size">-</td><td class="date">-</td></tr>\r\n`
  for (const e of entries) {
    const dir = e.type === 'directory'
    const name = e.name + (dir ? '/' : '')
    s += `<tr><td class="link"><a href="${encodeURIComponent(e.name).replace(/%2B/g, '+')}${dir ? `/${keep}` : ''}" title="${html(e.name)}">${html(name)}</a></td><td class="size">${dir ? '-' : size(e.size)}</td><td class="date">${date(e.mtime)}</td></tr>\r\n`
  }
  return `${s}</tbody></table>`
}

const listings = new Map() // path -> { at, entries }
async function listing(path) {
  const hit = listings.get(path)
  if (hit && Date.now() - hit.at < 60e3) return structuredClone(hit.entries)
  const r = await fetch(`${RAW}/json${path}`)
  if (!r.ok) return null
  // nginx hides dotfiles; raw's config also hides the root favicon.
  const entries = (await r.json()).filter(e => !e.name.startsWith('.') && !(path === '/' && e.name === 'favicon.ico'))
  listings.set(path, { at: Date.now(), entries })
  return structuredClone(entries)
}

const LIVE = '<script>new EventSource("/__dev").onmessage=()=>location.reload()</script>'

// --- server -----------------------------------------------------------------
function proxy(req, res) {
  const up = request(`${RAW}${req.url}`, { method: req.method, headers: { ...req.headers, host: new URL(RAW).host } }, r => {
    const h = { ...r.headers }
    if (h.location?.startsWith(RAW)) h.location = h.location.slice(RAW.length)
    res.writeHead(r.statusCode, h)
    r.pipe(res)
  })
  up.on('error', e => {
    if (res.headersSent) return res.destroy()
    res.writeHead(502).end(String(e))
  })
  req.pipe(up)
}

const TYPES = { js: 'text/javascript', avif: 'image/avif', webp: 'image/webp', woff2: 'font/woff2', jpg: 'image/jpeg', png: 'image/png', html: 'text/html' }

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const path = decodeURIComponent(url.pathname)
  try {
    if (path === '/__dev') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
      clients.add(res)
      req.on('close', () => clients.delete(res))
      return
    }
    if (path.startsWith('/.theme/r/')) {
      const f = path.slice('/.theme/r/'.length)
      const body = await readFile(new URL(`r/${f}`, dist)).catch(() => null)
      if (!body) return res.writeHead(404).end()
      res.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-cache' })
      return res.end(body)
    }
    if (path.endsWith('/') && (req.method === 'GET' || req.method === 'HEAD') && !path.startsWith('/json/') && !path.startsWith('/t/')) {
      const entries = await listing(url.pathname)
      if (entries) {
        const [before, after] = await Promise.all(['nginx-before.html', 'nginx-after.html'].map(f => readFile(new URL(f, dist), 'utf8')))
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' })
        return res.end(`${before}${table(path, entries, url.searchParams)}\n${after.replace('</body>', `${LIVE}</body>`)}`)
      }
    }
    proxy(req, res)
  } catch (e) {
    console.error(e)
    res.writeHead(500).end(String(e))
  }
}).listen(PORT, () => console.log(`raw theme dev server: http://localhost:${PORT}  (proxying ${RAW})`))
