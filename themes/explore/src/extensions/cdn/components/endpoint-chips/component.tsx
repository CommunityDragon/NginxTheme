import type { FunctionComponent } from "preact";
import type { Translate } from "../../../../lib/dict";
import { ENDPOINTS } from "../../state/endpoints";
import { EndpointThumb } from "../endpoint-thumb";

export interface Props {
  /** the extension's strings */
  t: Translate;
  /** the endpoint shown */
  current: string;
  /** an endpoint's image for the values picked */
  image: (endpoint: string) => string;
}

/** the endpoints as a row of chips: the side list's stand-in where #side is hidden */
export const EndpointChips: FunctionComponent<Props> = ({ t, current, image }) => (
  <>
    {Object.entries(ENDPOINTS).map(([k, e]) => {
      const on = k === current;
      return (
        <button
          type="button"
          class={on ? "on" : undefined}
          data-ep={k}
          aria-current={on ? "true" : undefined}
        >
          <EndpointThumb src={image(k)} icon={e[2] === "JSON" ? "json" : undefined} />
          {t(k)}
        </button>
      );
    })}
  </>
);

if (import.meta.env.MODE === "development") EndpointChips.displayName = "EndpointChips";
