import type { FunctionComponent } from "preact";
import { JsonBlock } from "../../../../components/json-block";
import type { Translate } from "../../../../lib/dict";
import type { Param, Values } from "../../state/endpoints";
import { sampleJson } from "../../state/values";

export interface Props {
  /** the extension's strings */
  t: Translate;
  /** the endpoint shown */
  endpoint: string;
  /** its preview shape: words for cdn-preview--<word> modifiers ("small checkered", "wide", …) */
  shape: string;
  /** it serves JSON: the preview is a sample of it */
  json: boolean;
  /** its image on latest */
  src: string;
  /** its parameters */
  params: Param[];
  /** the values picked */
  values: Values;
}

/** the endpoint's image (with what it shows) or the start of its JSON */
export const EndpointPreview: FunctionComponent<Props> = (p) => {
  const { t, values: v } = p;
  const modifiers = p.shape
    .split(" ")
    .filter(Boolean)
    .map((w) => ` cdn-preview--${w}`)
    .join("");
  return (
    <div class={`cdn-preview${modifiers}`}>
      {p.json ? (
        <JsonBlock src={sampleJson(v.champion)} />
      ) : (
        <>
          <img src={p.src} alt={`${v.champion}, ${t(p.endpoint)}`} />
          <span class="cdn-preview__badge">
            {[
              p.params.includes("id") ? t("iconN", { n: v.id }) : v.champion,
              p.params.includes("skin") ? t("skinN", { n: v.skin }) : "",
              p.params.includes("ability") ? v.ability.toUpperCase() : "",
            ]
              .filter(Boolean)
              .join(", ")}
          </span>
        </>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") EndpointPreview.displayName = "EndpointPreview";
