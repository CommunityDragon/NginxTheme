import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import { CopyButton } from "../copy-button";
import { UrlText } from "../url-text";

export interface Props {
  /** the link's URL */
  url: string;
  /** the route's patch ("latest", "pbe", "val/latest", "14.1", …) */
  patch: string;
  /** the version that patch is on now; "" when unknown */
  version: string;
  /** "patch" while the link is pinned to that version (data-tab, handled in index.tsx) */
  tab: string;
}

/** "Link": the URL to copy, which a latest/pbe patch offers pinned to its current version too */
export const LinkBlock: FunctionComponent<Props> = ({ url, patch, version, tab }) => {
  // latest/pbe (or val/latest) links can be pinned to the version they are on now
  const pin = version && /^(\w+\/)?(latest|pbe)$/.test(patch);
  const link =
    pin && tab === "patch"
      ? url.replace(`/${patch}/`, `/${patch.replace(/[^/]+$/, version)}/`)
      : url;
  return (
    <>
      <h4>{t("details.link")}</h4>
      {pin ? (
        <div class="tabs" role="group">
          <button type="button" data-tab="latest" class={tab !== "patch" ? "on" : ""}>
            {t("details.latest")}
          </button>
          <button type="button" data-tab="patch" class={tab === "patch" ? "on" : ""}>
            {t("details.patch", { v: version })}
          </button>
        </div>
      ) : null}
      <div class="details-url">
        <UrlText url={link} />
        <CopyButton url={link} />
      </div>
      {pin ? (
        <p class="hint">{t(tab === "patch" ? "details.patchHint" : "details.latestHint")}</p>
      ) : null}
    </>
  );
};

if (import.meta.env.MODE === "development") LinkBlock.displayName = "LinkBlock";
