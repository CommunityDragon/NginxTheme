// The sprite's folder, as every row of the side lists starts.
import type { FunctionComponent } from "preact";

/** none */
export type Props = Record<string, never>;

/** the folder icon from the page's sprite */
export const FolderIcon: FunctionComponent<Props> = () => (
  <svg class="i folder-icon" aria-hidden="true">
    <use href="#i-folder" />
  </svg>
);

if (import.meta.env.MODE === "development") FolderIcon.displayName = "FolderIcon";
