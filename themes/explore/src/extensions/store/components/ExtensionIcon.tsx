// An extension's own icon: a picture from its host, so an SVG in it can do nothing.
import type { FunctionComponent } from "preact";
import type { Entry } from "../state/entry";
import { EXTENSIONS_HOST } from "../state/hosts";

export interface ExtensionIconProps {
  entry: Pick<Entry, "icon">;
  /** where it is served from; a developer's own is on their computer */
  host?: string;
  /** px */
  size: number;
}

export const ExtensionIcon: FunctionComponent<ExtensionIconProps> = ({
  entry,
  host = EXTENSIONS_HOST,
  size,
}) => (
  <img class="extension-icon" src={`${host}/${entry.icon}`} alt="" width={size} height={size} />
);

if (import.meta.env.MODE === "development") {
  ExtensionIcon.displayName = "ExtensionIcon";
}
