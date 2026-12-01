// The builder's heading: the endpoint's name, what it serves and its format.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";

/** EndpointHeader's props */
export interface EndpointHeaderProps {
  /** the extension's strings */
  t: Translate;
  /** the endpoint shown */
  endpoint: string;
  /** its MIME label ("PNG", "JSON", …) */
  kind: string;
}

/** the endpoint's name, what it serves and its format */
export const EndpointHeader: FunctionComponent<EndpointHeaderProps> = ({ t, endpoint, kind }) => (
  <div class="cdn-header">
    <div>
      <h2>{t(endpoint)}</h2>
      <p>{t(`${endpoint}D`)}</p>
    </div>
    <span class="cdn-kind">{kind}</span>
  </div>
);

if (import.meta.env.MODE === "development") {
  EndpointHeader.displayName = "EndpointHeader";
}
