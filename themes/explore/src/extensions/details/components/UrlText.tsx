// A URL shown in one line, cut on the left.
import type { FunctionComponent } from "preact";

/** UrlText's props */
export interface UrlTextProps {
  /** the URL */
  url: string;
  /** show the host too (the CDN's); else the path alone */
  keepHost?: boolean;
}

/** a URL in a one-line box: cut on the left (CSS), so the file name at the end stays readable */
export const UrlText: FunctionComponent<UrlTextProps> = ({ url, keepHost = false }) => (
  <span class="details-url__text" title={url}>
    <bdi>{keepHost ? url.replace(/^https?:\/\//, "") : url.replace(/^https?:\/\/[^/]+/, "")}</bdi>
  </span>
);

if (import.meta.env.MODE === "development") {
  UrlText.displayName = "UrlText";
}
