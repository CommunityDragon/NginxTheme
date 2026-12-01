// The builder's preview: the endpoint's image or the start of its JSON.
import type { FunctionComponent } from "preact";
import { JsonBlock } from "../../../components/JsonBlock";
import type { Translate } from "../../../lib/dict";
import type { Param, Values } from "../state/endpoints";
import { sampleJson } from "../state/values";

/** EndpointPreview's props */
export interface EndpointPreviewProps {
  /** the extension's strings */
  t: Translate;
  /** the endpoint shown */
  endpoint: string;
  /** its preview shape: words for cdn-preview--<word> modifiers ("small checkered", "wide", …) */
  shape: string;
  /** it serves JSON: the preview is a sample of it */
  isJson: boolean;
  /** its image on latest */
  src: string;
  /** its parameters */
  params: Param[];
  /** the values picked */
  values: Values;
}

/** the endpoint's image (with what it shows) or the start of its JSON */
export const EndpointPreview: FunctionComponent<EndpointPreviewProps> = (props) => {
  const { t, values } = props;
  const modifiers = props.shape
    .split(" ")
    .filter(Boolean)
    .map((word) => ` cdn-preview--${word}`)
    .join("");
  return (
    <div class={`cdn-preview${modifiers}`}>
      {props.isJson ? (
        <JsonBlock src={sampleJson(values.champion)} />
      ) : (
        <>
          <img src={props.src} alt={`${values.champion}, ${t(props.endpoint)}`} />
          <span class="cdn-preview__badge">
            {[
              props.params.includes("id") ? t("iconN", { n: values.id }) : values.champion,
              props.params.includes("skin") ? t("skinN", { n: values.skin }) : "",
              props.params.includes("ability") ? values.ability.toUpperCase() : "",
            ]
              .filter(Boolean)
              .join(", ")}
          </span>
        </>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  EndpointPreview.displayName = "EndpointPreview";
}
