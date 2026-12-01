// The builder's reference: the pattern, each parameter and a format note.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { breakAfter, rawHtml } from "../../../lib/markup";
import type { Param } from "../state/endpoints";

/** EndpointReference's props */
export interface EndpointReferenceProps {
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
export const EndpointReference: FunctionComponent<EndpointReferenceProps> = ({
  t,
  pattern,
  params,
  kind,
}) => {
  // the pattern with a break chance after each "/" and its parameters in bold
  const parts = pattern
    .split(/(\{\w+\})/)
    .flatMap((part, i) => (i % 2 ? <b>{part}</b> : breakAfter(part, /\//g)));
  return (
    <section class="cdn-reference">
      <h3>{t("pattern")}</h3>
      <code class="cdn-reference__pattern">/{parts}</code>
      <h3>{t("params")}</h3>
      <dl>{params.flatMap((param) => [<dt>{param}</dt>, <dd {...rawHtml(t(`d_${param}`))} />])}</dl>
      <p class="hint">{kind === "JSON" ? t("json") : t("img", { k: kind })}</p>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  EndpointReference.displayName = "EndpointReference";
}
