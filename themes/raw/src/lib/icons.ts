// HTML for a listing row's icon and name.
//
// Images get a lazily loaded thumbnail (raw serves small versions under /t/). Every other file gets
// a CSS mask icon, and its class picks the glyph: fo = folder, im = image, au = audio, cd = code or
// data, fi = any other file (see styles/listing/table.css).

/** Files raw can make a thumbnail for. */
export const THUMBNAIL_FILE = /\.(png|jpe?g|webp)$/i
const IMAGE_FILE = /\.(tex|dds|svg|gif|tga|bmp|ico|atlas)$/i
const AUDIO_FILE = /\.(wem|bnk|ogg|wav|mp3|webm|mp4)$/i
const CODE_FILE =
  /\.(json|js|css|html?|xml|txt|lua|py|ini|cfg|yaml|stringtable|csv|md|preload|luabin|bin)$/i

/** Escapes text for use in HTML content and double-quoted attributes. */
export const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

/**
 * The icon for a row.
 *
 * @param name decoded file or folder name; folder names end in "/"
 * @param url the entry's absolute, URL-encoded address
 * @param showFullSize the image is small enough for the grid view to show it at full size, so the
 *   full-size URL is kept in data-f for the grid to swap in
 */
export function iconHtml(name: string, url: string, showFullSize?: boolean) {
  if (name.endsWith('/')) return '<i class="file-icon file-icon-folder"></i>'

  if (THUMBNAIL_FILE.test(name))
    return `<img class="file-icon" loading="lazy" decoding="async" alt="" src="/t${escapeHtml(url)}"${showFullSize ? ` data-f="${escapeHtml(url)}"` : ''}>`

  // Any other file: a mask icon whose class picks the glyph.
  return `<i class="file-icon ${IMAGE_FILE.test(name) ? 'file-icon-image' : AUDIO_FILE.test(name) ? 'file-icon-audio' : CODE_FILE.test(name) ? 'file-icon-code' : 'file-icon-file'}"></i>`
}

/**
 * A file or folder name as HTML, with the extension in its own span so CSS can dim it.
 * Folders lose their trailing "/".
 *
 * @param highlights sorted, non-overlapping [start, end) character ranges to wrap in <mark>
 *   (the parts of the name a search matched)
 */
export function nameHtml(name: string, highlights: [number, number][] = []) {
  const isFolder = name.endsWith('/')
  if (isFolder) name = name.slice(0, -1)

  /** name[from, to) as escaped HTML, with the highlighted parts in <mark>. */
  const markedText = (from: number, to: number) => {
    let html = ''
    let position = from
    for (const [highlightStart, highlightEnd] of highlights) {
      const markStart = Math.max(highlightStart, position)
      const markEnd = Math.min(highlightEnd, to)
      if (markStart < markEnd) {
        html += `${escapeHtml(name.slice(position, markStart))}<mark>${escapeHtml(name.slice(markStart, markEnd))}</mark>`
        position = markEnd
      }
    }
    return html + escapeHtml(name.slice(position, to))
  }

  // No extension: a folder, a name without a dot, or a dotfile such as ".gitignore".
  const dotIndex = isFolder ? -1 : name.lastIndexOf('.')
  if (dotIndex <= 0) return `<span>${markedText(0, name.length)}</span>`

  // A narrow grid tile truncates the base name in the middle ("profileic…1000.png"). The last four
  // characters before the extension (.name-tail) and the extension itself (.name-ext) always stay visible, since
  // numbered siblings usually differ only there (styles/listing/grid.css: #list td a>.name-label).
  const tailStart = dotIndex > 9 ? dotIndex - 4 : dotIndex
  return `<span class="name-label"><span class="name-base">${markedText(0, tailStart)}</span>${tailStart < dotIndex ? `<span class="name-tail">${markedText(tailStart, dotIndex)}</span>` : ''}<span class="name-ext">${markedText(dotIndex, name.length)}</span></span>`
}
