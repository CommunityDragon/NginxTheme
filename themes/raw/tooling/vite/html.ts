// Text helpers for an HTML template that nginx serves in two halves. The build (nginx-pages.ts)
// and the dev server use the same ones, so both cut the page the same way.
import { cutListing } from "../../../../shared/tooling/pages.ts";

const CODE = /(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi;

/**
 * Applies `edit` to the HTML outside every <script> and <style> body, which it leaves untouched.
 */
export function outsideCode(html: string, edit: (html: string) => string): string {
  if (html.includes("\0")) {
    throw new Error("the HTML holds a NUL character");
  }
  const bodies: string[] = [];
  const masked = html.replace(CODE, (_, open: string, _tag, body: string, close: string) => {
    bodies.push(body);
    return `${open}\0${bodies.length - 1}\0${close}`;
  });
  return edit(masked).replace(/\0(\d+)\0/g, (_, i: string) => bodies[+i]);
}

// A start tag, with quoted attribute values kept whole (a value may hold ">").
const START_TAG = /<[a-zA-Z](?:[^>"']|"[^"]*"|'[^']*')*>/g;
// Inside a start tag: a quoted value (kept as it is), or a line break with the spaces around it.
const QUOTED_OR_LINE_BREAK = /("[^"]*"|'[^']*')|\s*\n\s*/g;

/**
 * Drops comments and the line breaks between tags, as the hand-written pages had none. A space
 * between two tags on one line stays, since it is visible text. A tag written over several lines
 * (one attribute per line) is joined back onto one, with one space between its attributes.
 */
export function collapse(html: string): string {
  return outsideCode(html, (page) =>
    page
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/>\s*\n\s*</g, "><")
      .replace(START_TAG, (tag) =>
        tag.replace(QUOTED_OR_LINE_BREAK, (_lineBreak, quoted?: string) => quoted ?? " "),
      ),
  ).trim();
}

/**
 * The listing page cut at its marker (shared/tooling/pages.ts) and collapsed: the header, ending
 * with the <h1> fancyindex continues, and the footer, from after the </h1>.
 */
export function listingHalves(html: string): [before: string, after: string] {
  const [before, after] = cutListing(html);
  return [collapse(before), collapse(after)];
}
