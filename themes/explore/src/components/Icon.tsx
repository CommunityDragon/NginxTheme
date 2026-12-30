// An icon: the page's sprite symbol (<use href="#i-<name>">) or, for the few the sprite lacks, an
// inline lucide path on the 24px grid.
import type { FunctionComponent, JSX } from "preact";

/** Icon's props */
export interface IconProps {
  /** a sprite symbol's id without "i-", or one of PATHS below */
  name: string;
  /** classes after "i", e.g. "sm" */
  class?: string;
}

const PATHS: Record<string, JSX.Element> = {
  file: (
    <>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    </>
  ),
  copy: (
    <>
      <rect width="14" height="14" x="8" y="8" rx="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </>
  ),
  download: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="m7 10 5 5 5-5" />
      <path d="M12 15V3" />
    </>
  ),
  lock: (
    <>
      <rect width="18" height="11" x="3" y="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </>
  ),
  play: (
    <path d="M5 5a2 2 0 0 1 3-1.7l12 7a2 2 0 0 1 0 3.4l-12 7A2 2 0 0 1 5 19Z" fill="currentColor" />
  ),
  forward: (
    <>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </>
  ),
  minus: <path d="M5 12h14" />,
  plus: (
    <>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </>
  ),
  expand: (
    <>
      <path d="m7 15 5 5 5-5" />
      <path d="m7 9 5-5 5 5" />
    </>
  ),
};

/** an <svg class="i"> icon, aria-hidden: the label is the control's */
export const Icon: FunctionComponent<IconProps> = ({ name, class: extraClass = "" }) =>
  PATHS[name] ? (
    <svg class={`i ${extraClass}`} viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  ) : (
    <svg class={`i ${extraClass}`} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  );

if (import.meta.env.MODE === "development") {
  Icon.displayName = "Icon";
}
