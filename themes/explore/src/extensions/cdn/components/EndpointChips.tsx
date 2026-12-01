// The endpoints as a row of chips, for screens too narrow for the side list.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { ENDPOINTS } from "../state/endpoints";
import { EndpointThumb } from "./EndpointThumb";

/** EndpointChips's props */
export interface EndpointChipsProps {
  /** the extension's strings */
  t: Translate;
  /** the endpoint shown */
  current: string;
  /** an endpoint's image for the values picked */
  image: (endpoint: string) => string;
}

/** the endpoints as a row of chips: the side list's stand-in where #side is hidden */
export const EndpointChips: FunctionComponent<EndpointChipsProps> = ({ t, current, image }) => (
  <>
    {Object.entries(ENDPOINTS).map(([endpoint, spec]) => {
      const isCurrent = endpoint === current;
      return (
        <button
          type="button"
          class={isCurrent ? "on" : undefined}
          data-ep={endpoint}
          aria-current={isCurrent ? "true" : undefined}
        >
          <EndpointThumb src={image(endpoint)} icon={spec[2] === "JSON" ? "json" : undefined} />
          {t(endpoint)}
        </button>
      );
    })}
  </>
);

if (import.meta.env.MODE === "development") {
  EndpointChips.displayName = "EndpointChips";
}
