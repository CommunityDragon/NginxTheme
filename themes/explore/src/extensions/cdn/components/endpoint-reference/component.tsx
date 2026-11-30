import type { FunctionComponent } from "preact";
import type { Translate } from "../../../../lib/dict";
import { breakAfter, rawHtml } from "../../../../lib/markup";
import type { Param } from "../../state/endpoints";

export interface Props {
  /** the extension's strings */
  t: Translate;
  /** the URL's pattern after the host, "{patch}/…" */
  pattern: string;
  /** its parameters */
  params: Param[];
  /** its MIME label; "JSON" gets its own note */
  kind: string;
}

/** the pattern, what each parameter takes, and a note on the format */
export const EndpointReference: FunctionComponent<Props> = ({ t, pattern, params, kind }) => {
  // the pattern with a break chance after each "/" and its parameters in bold
  const parts = pattern
    .split(/(\{\w+\})/)
    .flatMap((x, i) => (i % 2 ? <b>{x}</b> : breakAfter(x, /\//g)));
  return (
    <section class="cdn-reference">
      <h3>{t("pattern")}</h3>
      <code class="cdn-reference__pattern">/{parts}</code>
      <h3>{t("params")}</h3>
      <dl>{params.flatMap((p) => [<dt>{p}</dt>, <dd {...rawHtml(t(`d_${p}`))} />])}</dl>
      <p class="hint">{kind === "JSON" ? t("json") : t("img", { k: kind })}</p>
    </section>
  );
};

if (import.meta.env.MODE === "development") EndpointReference.displayName = "EndpointReference";
