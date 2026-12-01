// A search match shown in a <mark> inside the matched text.
import type { ComponentChildren } from "preact";

/** the text with the first case-insensitive match of query (already trimmed) in a <mark>; `map`
 *  renders each piece, so break chances can go inside the mark too */
export const highlight = (
  text: string,
  query: string,
  map: (piece: string) => ComponentChildren = (piece) => piece || null,
): ComponentChildren => {
  const start = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (start < 0) {
    return map(text);
  }
  const end = start + query.length;
  return [
    map(text.slice(0, start)),
    <mark>{map(text.slice(start, end))}</mark>,
    map(text.slice(end)),
  ];
};
