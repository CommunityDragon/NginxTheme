// The side list: the endpoints by group, then the docs link.
import type { FunctionComponent, JSX } from "preact";
import type { Translate } from "../../../lib/dict";
import { ENDPOINTS } from "../state/endpoints";
import { EndpointThumb } from "./EndpointThumb";

/** SideList's props */
export interface SideListProps {
  /** the extension's strings */
  t: Translate;
  /** the endpoint shown */
  current: string;
  /** an endpoint's image for the values picked */
  image: (endpoint: string) => string;
}

/** #side: the endpoints by group, then the docs link */
export const SideList: FunctionComponent<SideListProps> = ({ t, current, image }) => {
  const items: JSX.Element[] = [];
  let group = "";
  for (const [endpoint, spec] of Object.entries(ENDPOINTS)) {
    if (spec[0] !== group) {
      group = spec[0];
      items.push(<div class="side-list__heading">{t(group)}</div>);
    }
    const isCurrent = endpoint === current;
    items.push(
      <button
        type="button"
        class={isCurrent ? "side-list__item on" : "side-list__item"}
        data-ep={endpoint}
        aria-current={isCurrent ? "true" : undefined}
      >
        <EndpointThumb src={image(endpoint)} icon={spec[2] === "JSON" ? "json" : undefined} />
        <span class="side-list__text">{t(endpoint)}</span>
        <span class="side-list__kind">{spec[2]}</span>
      </button>,
    );
  }
  return (
    <>
      {items}
      <div class="side-list__heading">{t("reference")}</div>
      <a class="side-list__item" href="?view=docs">
        <EndpointThumb icon="book" />
        <span class="side-list__text">{t("docs")}</span>
      </a>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SideList.displayName = "SideList";
}
