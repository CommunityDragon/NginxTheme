// The ranked emblem view: the mock's emblem stage (PNG with the animated wings video behind it), a
// tier ladder of mini crests and the files shown. The chosen tier lives in the hash (#gold).
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import { t } from "../../../core/i18n";
import { patchOrLatest, plainListingUrl } from "../../../lib/game-data";
import { allowsMotion, TIERS } from "../state/tiers";

/** EmblemView's props */
export interface EmblemViewProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** each tier's emblem PNG in this folder's listing, by tier */
  emblemUrls: Map<string, string>;
}

/** the emblem stage of the tier in the hash, the tier ladder and the files shown */
export const EmblemView: FunctionComponent<EmblemViewProps> = ({ patch, emblemUrls }) => {
  const shownTiers = TIERS.filter((candidate) => emblemUrls.has(candidate));
  const tierFromHash = () => {
    const hashTier = location.hash.slice(1);
    return shownTiers.includes(hashTier) ? hashTier : shownTiers[0];
  };
  const [tier, setTier] = useState(tierFromHash);
  useEffect(() => {
    const onHashChange = () => setTier(tierFromHash());
    addEventListener("hashchange", onHashChange);
    return () => removeEventListener("hashchange", onHashChange);
  }, []);
  if (!tier)
    return (
      <div class="view-error" role="alert">
        <b>{t("emblem.none")}</b>
        <a class="text-link" href={plainListingUrl()}>
          {t("champion.plain")}
        </a>
      </div>
    );
  const assetRoot = `/${patchOrLatest(patch)}/plugins/rcp-fe-lol-static-assets/global/default/`;
  const pngUrl = emblemUrls.get(tier) as string;
  const videoUrl =
    tier !== "iron" ? `${assetRoot}videos/ranked/emblem-wings-magic-${tier}.webm` : "";
  const playsVideo = videoUrl && allowsMotion();
  const tierName = (tierKey: string) => t(`emblem.tier.${tierKey}`);
  return (
    <div class="emblem-view">
      <div class="emblem-view__layout">
        <div class="emblem-view__stage">
          {playsVideo && (
            <video
              key={videoUrl}
              src={videoUrl}
              autoplay
              loop
              muted
              playsinline
              tabIndex={-1}
              aria-hidden="true"
              onError={(e) => {
                (e.currentTarget as HTMLElement).hidden = true;
              }}
            />
          )}
          <img key={pngUrl} src={pngUrl} alt={tierName(tier)} />
          {/* emt: lang.css drops the CJK and Thai letter-spacing on the tier name */}
          <span class="emblem-view__tier emt">
            {tierName(tier)}
            {playsVideo && <small>{t("emblem.wings")}</small>}
          </span>
        </div>
        <div class="emblem-view__ladder" role="listbox" aria-label={t("emblem.title")}>
          {shownTiers.map((rung) => (
            <button
              type="button"
              role="option"
              aria-selected={rung === tier}
              class={`emblem-view__rung${rung === tier ? " is-selected" : ""}`}
              title={tierName(rung)}
              aria-label={tierName(rung)}
              onClick={() => {
                history.replaceState(null, "", `#${rung}`);
                setTier(rung);
              }}
            >
              <img src={`${assetRoot}images/ranked-mini-crests/${rung}.svg`} alt="" />
              <span aria-hidden="true">{tierName(rung)}</span>
            </button>
          ))}
        </div>
        <div class="emblem-view__links">
          <a class="chip" href={pngUrl}>
            <Icon name="link" class="sm" />
            emblem-{tier}.png
          </a>
          {videoUrl && (
            <a class="chip" href={videoUrl}>
              <Icon name="link" class="sm" />
              emblem-wings-magic-{tier}.webm
            </a>
          )}
          <a class="chip" href={`${assetRoot}images/ranked-mini-crests/`}>
            <Icon name="folder" class="sm" />
            ranked-mini-crests
          </a>
        </div>
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") EmblemView.displayName = "EmblemView";
