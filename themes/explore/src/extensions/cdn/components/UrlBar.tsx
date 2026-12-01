// The link being built, its parameters as buttons, with copy and open.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import type { Param, Values } from "../state/endpoints";

/** UrlBar's props */
export interface UrlBarProps {
  /** the extension's strings */
  t: Translate;
  /** the URL's pattern after the host, "{patch}/…" */
  pattern: string;
  /** the values picked */
  values: Values;
  /** the URL the copy button copies */
  url: string;
  /** the URL the open button opens (an endpoint's image on latest) */
  open: string;
}

/** the link itself, each parameter a button that opens its popover, with copy and open */
export const UrlBar: FunctionComponent<UrlBarProps> = ({ t, pattern, values, url, open }) => {
  const path = urlPath(pattern, values, t);
  return (
    <div class="cdn-url">
      <div class="cdn-url__text">
        <span class="cdn-url__host">
          {"https://"}
          <wbr />
          cdn.communitydragon.org
        </span>
        <span class="cdn-url__slash">/</span>
        {path}
      </div>
      <span class="cdn-url__actions">
        <button type="button" class="btn primary" data-copy={url}>
          <Icon name="copy" class="sm" />
          {t("copy")}
        </button>
        <a class="btn" href={open} target="_blank" rel="noopener">
          <Icon name="ext" class="sm" />
          {t("open")}
        </a>
      </span>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  UrlBar.displayName = "UrlBar";
}

/** the pattern's parts with a slash (and a line-break chance) between them, each {param} a button */
function urlPath(pattern: string, values: Values, t: Translate) {
  return pattern.split("/").flatMap((part, i) => {
    const match = part.match(/^\{(\w+)\}$/);
    const segment = match ? (
      <button
        type="button"
        class="cdn-url__value"
        data-fp={match[1]}
        aria-haspopup="true"
        aria-expanded="false"
        title={t("change", { p: t(`p_${match[1]}`) })}
      >
        {values[match[1] as Param]}
      </button>
    ) : (
      part
    );
    return i ? [<span class="cdn-url__slash">/</span>, <wbr />, segment] : [segment];
  });
}
