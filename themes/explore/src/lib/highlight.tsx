import type { ComponentChildren } from "preact";

/** text with the first case-insensitive match of query (already trimmed) in a <mark>; `map`
 *  renders each piece, so break chances can go inside the mark too */
export const highlight = (
  text: string,
  query: string,
  map: (piece: string) => ComponentChildren = (x) => x || null,
): ComponentChildren => {
  const i = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (i < 0) return map(text);
  const j = i + query.length;
  return [map(text.slice(0, i)), <mark>{map(text.slice(i, j))}</mark>, map(text.slice(j))];
};
