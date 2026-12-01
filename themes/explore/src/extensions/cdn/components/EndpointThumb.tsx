// An endpoint's small picture, or its icon when it has none.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";

/** EndpointThumb's props */
export interface EndpointThumbProps {
  /** the endpoint's image; unused with an icon */
  src?: string;
  /** an icon in place of an image (a JSON endpoint, the docs link) */
  icon?: string;
}

/** an endpoint's small picture in the side list and the chips */
export const EndpointThumb: FunctionComponent<EndpointThumbProps> = ({ src, icon }) =>
  icon ? (
    <span class="cdn-thumb cdn-thumb--icon">
      <Icon name={icon} />
    </span>
  ) : (
    <img loading="lazy" class="cdn-thumb" src={src} alt="" />
  );

if (import.meta.env.MODE === "development") {
  EndpointThumb.displayName = "EndpointThumb";
}
