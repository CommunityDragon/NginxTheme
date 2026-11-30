import type { FunctionComponent } from "preact";
import { Icon } from "../../../../components/icon";
import type { Translate } from "../../../../lib/dict";
import type { Param, Values } from "../../state/endpoints";

export interface Props {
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
export const UrlBar: FunctionComponent<Props> = ({ t, pattern, values, url, open }) => {
  const path = pattern.split("/").flatMap((p, i) => {
    const m = p.match(/^\{(\w+)\}$/);
    const s = m ? (
      <button
        type="button"
        class="cdn-url__value"
        data-fp={m[1]}
        aria-haspopup="true"
        aria-expanded="false"
        title={t("change", { p: t(`p_${m[1]}`) })}
      >
        {values[m[1] as Param]}
      </button>
    ) : (
      p
    );
    return i ? [<span class="cdn-url__slash">/</span>, <wbr />, s] : [s];
  });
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
      <span class="acts">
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

if (import.meta.env.MODE === "development") UrlBar.displayName = "UrlBar";
