// The panel's icons.
import type { FunctionComponent, JSX } from "preact";

/** PanelIcon's props */
export interface PanelIconProps {
  /** "star", "copy" or "download" (drawn here), else a sprite symbol's id without "i-" */
  name: string;
  /** drawn small (.sm), as most of the panel's icons are */
  small?: boolean;
}

// the panel's own glyphs: the shared Icon draws copy and download with other paths, which would
// not render quite the same
const PATHS: Record<string, JSX.Element> = {
  star: (
    <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />
  ),
  copy: (
    <>
      <rect x="8" y="8" width="14" height="14" rx="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </>
  ),
  download: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />,
};

/** an icon of the panel: one of its own glyphs, or the page's sprite symbol */
export const PanelIcon: FunctionComponent<PanelIconProps> = ({ name, small = true }) => {
  const iconClass = small ? "i sm" : "i";
  return PATHS[name] ? (
    <svg class={iconClass} viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  ) : (
    <svg class={iconClass} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  );
};

if (import.meta.env.MODE === "development") {
  PanelIcon.displayName = "PanelIcon";
}
