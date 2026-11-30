import type { FunctionComponent, JSX } from "preact";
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

/** #side: the endpoints by group, then the docs link */
export const SideList: FunctionComponent<Props> = ({ t, current, image }) => {
  const items: JSX.Element[] = [];
  let group = "";
  for (const [k, e] of Object.entries(ENDPOINTS)) {
    if (e[0] !== group) {
      group = e[0];
      items.push(<div class="sh">{t(group)}</div>);
    }
    const on = k === current;
    items.push(
      <button
        type="button"
        class={on ? "si on" : "si"}
        data-ep={k}
        aria-current={on ? "true" : undefined}
      >
        <EndpointThumb src={image(k)} icon={e[2] === "JSON" ? "json" : undefined} />
        <span class="t">{t(k)}</span>
        <span class="k">{e[2]}</span>
      </button>,
    );
  }
  return (
    <>
      {items}
      <div class="sh">{t("reference")}</div>
      <a class="si" href="?view=docs">
        <EndpointThumb icon="book" />
        <span class="t">{t("docs")}</span>
      </a>
    </>
  );
};

if (import.meta.env.MODE === "development") SideList.displayName = "SideList";
