// The panel's "Link" block: the URL to copy, and a version-pinned one.
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { CopyButton } from "./CopyButton";
import { UrlText } from "./UrlText";

/** LinkBlock's props */
export interface LinkBlockProps {
  /** the link's URL */
  url: string;
  /** the route's patch ("latest", "pbe", "val/latest", "14.1", …) */
  patch: string;
  /** the version that patch is on now; "" when unknown */
  version: string;
  /** "patch" while the link is pinned to that version (data-tab, handled in state/clicks.ts) */
  tab: string;
}

/** "Link": the URL to copy, which latest offers pinned to its current version too */
export const LinkBlock: FunctionComponent<LinkBlockProps> = ({ url, patch, version, tab }) => {
  // latest (or val/latest) links can be pinned to the version they are on now; the version of pbe has
  // no folder of its own yet
  const canPin = version && /^(\w+\/)?latest$/.test(patch);
  const link =
    canPin && tab === "patch"
      ? url.replace(`/${patch}/`, `/${patch.replace(/[^/]+$/, version)}/`)
      : url;
  return (
    <>
      <h4>{t("details.link")}</h4>
      {canPin ? (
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
      {canPin ? (
        <p class="hint">{t(tab === "patch" ? "details.patchHint" : "details.latestHint")}</p>
      ) : null}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  LinkBlock.displayName = "LinkBlock";
}
