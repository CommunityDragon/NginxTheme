// Row icon for a file name: a lazy thumbnail for images (served small by /t/),
// otherwise a mask icon whose class picks the glyph (see .fo/.fi/... in styles/listing/table.css).
export const THUMB = /\.(png|jpe?g|webp)$/i
const IMAGE = /\.(tex|dds|svg|gif|tga|bmp|ico|atlas)$/i
const AUDIO = /\.(wem|bnk|ogg|wav|mp3|webm|mp4)$/i
const CODE =
  /\.(json|js|css|html?|xml|txt|lua|py|ini|cfg|yaml|stringtable|csv|md|preload|luabin|bin)$/i

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

/** name: decoded file/folder name (folders end in "/"); url: its absolute, encoded URL.
 *  full: the file is small enough to show at full size in the grid view. */
export function icon(name: string, url: string, full?: boolean) {
  if (name.endsWith('/')) return '<i class="ic fo"></i>'
  if (THUMB.test(name))
    return `<img class="ic" loading="lazy" decoding="async" alt="" src="/t${esc(url)}"${full ? ` data-f="${esc(url)}"` : ''}>`
  return `<i class="ic ${IMAGE.test(name) ? 'im' : AUDIO.test(name) ? 'au' : CODE.test(name) ? 'cd' : 'fi'}"></i>`
}

/** Name with a dimmed extension; folders lose their "/". marks: sorted [start, end) ranges to <mark>. */
export function label(name: string, marks: [number, number][] = []) {
  const dir = name.endsWith('/')
  if (dir) name = name.slice(0, -1)
  const seg = (a: number, b: number) => {
    let o = ''
    let i = a
    for (const [s, e] of marks) {
      const x = Math.max(s, i)
      const y = Math.min(e, b)
      if (x < y) {
        o += `${esc(name.slice(i, x))}<mark>${esc(name.slice(x, y))}</mark>`
        i = y
      }
    }
    return o + esc(name.slice(i, b))
  }
  const dot = dir ? -1 : name.lastIndexOf('.')
  if (dot <= 0) return `<span>${seg(0, name.length)}</span>`
  // A narrow tile cuts the base in the middle ("profileic…1000.png"): the end of the base (.t) and
  // the extension (.x) always show, as numbered siblings differ only there
  // (styles/listing/grid.css: #list td a>.lb).
  const cut = dot > 9 ? dot - 4 : dot
  return `<span class="lb"><span class="b">${seg(0, cut)}</span>${cut < dot ? `<span class="t">${seg(cut, dot)}</span>` : ''}<span class="x">${seg(dot, name.length)}</span></span>`
}
