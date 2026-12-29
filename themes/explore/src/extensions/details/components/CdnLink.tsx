// The panel's "Also on the CDN" block: the file's short link.
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { CopyButton } from "./CopyButton";
import { PanelIcon } from "./PanelIcon";
import { UrlText } from "./UrlText";

/** CdnLink's props */
export interface CdnLinkProps {
  /** the short link; "" while the CDN has not answered, and when the file has none */
  url: string;
}

/** the short link and its copy button. Without a link the block is not seen but keeps its room
 *  (details.css), so nothing moves when the CDN answers */
export const CdnLink: FunctionComponent<CdnLinkProps> = ({ url }) => (
  <section class={url ? "details-cdn" : "details-cdn is-empty"}>
    <h4>{t("details.cdn")}</h4>
    <div class="details-cdn__link">
      <PanelIcon name="globe" />
      <UrlText url={url} keepHost />
      <CopyButton url={url} />
    </div>
  </section>
);

if (import.meta.env.MODE === "development") {
  CdnLink.displayName = "CdnLink";
}
