// Small text helpers: decoding paths, counting words and escaping text for HTML.
import { t } from "./edition.ts";

/** decodeURIComponent, but returns the input unchanged when it is not valid percent-encoding. */
export const safeDecode = (encoded: string) => {
  try {
    return decodeURIComponent(encoded);
  } catch {
    return encoded;
  }
};

/**
 * "1 file", "2,000 files": `one` or `many` ("{0} file", "{0} files") with the count in the reader's
 * locale.
 */
export const plural = (count: number, one: string, many: string) =>
  t(count === 1 ? one : many, count.toLocaleString());

/** Escapes text for use in HTML content and double-quoted attributes. */
export const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** A search field's placeholder ("Search in <folder>") as HTML, with the folder in bold. */
export function searchPlaceholderHtml(placeholder: string) {
  // what the sentence has before and after the folder
  const [before, after] = t("Search in {0}", "\n").split("\n");
  if (!placeholder.startsWith(before) || !placeholder.endsWith(after)) {
    return escapeHtml(placeholder);
  }
  const scopeName = placeholder.slice(before.length, placeholder.length - after.length);
  return `${before}<b>${escapeHtml(scopeName)}</b>${after}`;
}
