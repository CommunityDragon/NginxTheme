// The palette's own icons: a bare inline svg, with no sprite and no "i" class (the shared
// src/components/Icon.tsx draws those; the palette's sheet styles this markup).
import type { FunctionComponent } from "preact";

const ICON_PATHS = {
  search: "M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16m10 18-4.3-4.3",
  file: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zm0 0v5h5",
  dir: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  copy: "M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1",
  check: "M5 12.5l4.5 4.5L19 7",
  page: "M5 18.5V5a2 2 0 0 1 2-2h12v18H7.5a2.5 2.5 0 0 1 0-5H19",
  picture:
    "M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18m0 4v5l3 2",
};

/** PaletteIcon's props */
export interface PaletteIconProps {
  /** which icon */
  name: keyof typeof ICON_PATHS;
}

/** one of the palette's icons, by name */
export const PaletteIcon: FunctionComponent<PaletteIconProps> = ({ name }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICON_PATHS[name]} />
  </svg>
);

if (import.meta.env.MODE === "development") {
  PaletteIcon.displayName = "PaletteIcon";
}
