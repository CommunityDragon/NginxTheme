// A symbol of the page's sprite. Land's own rather than src/components/icon, which another chunk
// shares: importing it would split it into a chunk of its own, one request more.
import type { FunctionComponent } from "preact";

/** SpriteIcon's props */
export interface Props {
  /** the symbol's id without "i-" */
  name: string;
  /** its classes */
  class?: string;
}

/** a symbol of the page's sprite */
export const SpriteIcon: FunctionComponent<Props> = ({ name, class: className = "i" }) => (
  <svg class={className} aria-hidden="true">
    <use href={`#i-${name}`} />
  </svg>
);

if (import.meta.env.MODE === "development") SpriteIcon.displayName = "SpriteIcon";
