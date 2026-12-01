// HTML for a listing row's icon and name.
//
// Images get a lazily loaded thumbnail (raw serves small versions under /t/). Every other file gets
// a CSS mask icon (class file-icon), and a second class picks the glyph: file-icon-folder,
// file-icon-image, file-icon-audio, file-icon-code (code or data) or file-icon-file (anything
// else).
// See parts/listing-table.css.
import { escapeHtml } from "./text.ts";

/** Files raw can make a thumbnail for. */
export const THUMBNAIL_FILE = /\.(png|jpe?g|webp)$/i;
const IMAGE_FILE = /\.(tex|dds|svg|gif|tga|bmp|ico|atlas)$/i;
const AUDIO_FILE = /\.(wem|bnk|ogg|wav|mp3|webm|mp4)$/i;

const CODE_FILE =
  /\.(json|js|css|html?|xml|txt|lua|py|ini|cfg|yaml|stringtable|csv|md|preload|luabin|bin)$/i;

/**
 * The icon for a row.
 *
 * @param name decoded file or folder name; folder names end in "/"
 * @param url the entry's absolute, URL-encoded address
 * @param showFullSize the image is small enough for the grid view to show it at full size, so the
 *   full-size URL is kept in data-full-src for the grid to swap in
 */
export function iconHtml(name: string, url: string, showFullSize?: boolean) {
  if (name.endsWith("/")) {
    return '<i class="file-icon file-icon--folder"></i>';
  }

  if (THUMBNAIL_FILE.test(name)) {
    const fullSizeAttribute = showFullSize ? ` data-full-src="${escapeHtml(url)}"` : "";
    return (
      '<img class="file-icon" loading="lazy" decoding="async" alt="" ' +
      `src="/t${escapeHtml(url)}"${fullSizeAttribute}>`
    );
  }

  // Any other file: a mask icon whose class picks the glyph.
  let glyphClass = "file-icon--file";
  if (IMAGE_FILE.test(name)) {
    glyphClass = "file-icon--image";
  } else if (AUDIO_FILE.test(name)) {
    glyphClass = "file-icon--audio";
  } else if (CODE_FILE.test(name)) {
    glyphClass = "file-icon--code";
  }
  return `<i class="file-icon ${glyphClass}"></i>`;
}

/**
 * A file or folder name as HTML, with the extension in its own span so CSS can dim it.
 * Folders lose their trailing "/".
 *
 * @param highlights sorted, non-overlapping [start, end) character ranges to wrap in <mark>
 *   (the parts of the name a search matched)
 */
export function nameHtml(listedName: string, highlights: [number, number][] = []) {
  const isFolder = listedName.endsWith("/");
  const name = isFolder ? listedName.slice(0, -1) : listedName;

  /** name[from, to) as escaped HTML, with the highlighted parts in <mark>. */
  const markedText = (from: number, to: number) => {
    let html = "";
    let position = from;
    for (const [highlightStart, highlightEnd] of highlights) {
      const markStart = Math.max(highlightStart, position);
      const markEnd = Math.min(highlightEnd, to);
      if (markStart < markEnd) {
        const textBefore = escapeHtml(name.slice(position, markStart));
        const markedPart = escapeHtml(name.slice(markStart, markEnd));
        html += `${textBefore}<mark>${markedPart}</mark>`;
        position = markEnd;
      }
    }
    return html + escapeHtml(name.slice(position, to));
  };

  // No extension: a folder, a name without a dot, or a dotfile such as ".gitignore".
  const dotIndex = isFolder ? -1 : name.lastIndexOf(".");
  if (dotIndex <= 0) {
    return `<span>${markedText(0, name.length)}</span>`;
  }

  // A narrow grid tile truncates the base name in the middle ("profileic…1000.png"). The last four
  // characters before the extension (.file-name__tail) and the extension itself (.file-name__extension) always stay
  // visible, since numbered siblings usually differ only there (parts/listing-grid.css: #list td
  // a>.file-name).
  const tailStart = dotIndex > 9 ? dotIndex - 4 : dotIndex;
  const tailHtml =
    tailStart < dotIndex
      ? `<span class="file-name__tail">${markedText(tailStart, dotIndex)}</span>`
      : "";
  return (
    '<span class="file-name">' +
    `<span class="file-name__base">${markedText(0, tailStart)}</span>` +
    tailHtml +
    `<span class="file-name__extension">${markedText(dotIndex, name.length)}</span>` +
    "</span>"
  );
}
