// The icons an added extension may use (sandbox/check-kit.ts lists their names): the site's own,
// and a few more only extensions need, as inline lucide paths on the 24px grid.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";

const PATHS: Record<string, string> = {
  check: "M20 6 9 17l-5-5",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM14 14h6v6h-6zM4 14h6v6H4z",
  image:
    "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4M21 15l-3-3a2 2 0 0 0-3 0l-9 9",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  note: "M12 20h9M16.4 3.6a2.1 2.1 0 0 1 3 3L7.4 18.6 3 20l1.4-4.4z",
  palette:
    "M12 3a9 9 0 1 0 0 18c1.2 0 2-.9 2-2 0-1.5-1-1.8-1-3 0-1 .8-1.5 2-1.5h2a4 4 0 0 0 4-4C21 6.3 17 3 12 3M7.5 11h.01M10 7.5h.01M14.5 7.5h.01",
  play: "M6 4l14 8-14 8z",
  plus: "M12 5v14M5 12h14",
  refresh: "M20 11A8 8 0 0 0 5.5 6.5L3 9M3 4v5h5M4 13a8 8 0 0 0 14.5 4.5L21 15M21 20v-5h-5",
  star: "M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  upload: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 8l5-5 5 5M12 3v12",
};

export interface KitIconProps {
  name: string;
  /** classes after "i", e.g. "sm" */
  class?: string;
}

/** an icon; the label is the control's */
export const KitIcon: FunctionComponent<KitIconProps> = ({ name, class: extraClass = "" }) =>
  PATHS[name] ? (
    <svg class={`i ${extraClass}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  ) : (
    <Icon name={name} class={extraClass} />
  );

if (import.meta.env.MODE === "development") {
  KitIcon.displayName = "KitIcon";
}
