// The ranked emblem view: the mock's emblem stage (PNG with the animated wings video behind it), a
// tier ladder of mini crests and the files shown. The chosen tier lives in the hash (#gold).
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../../api";
import { Icon } from "../../../components/Icon";
import { patchOrLatest, plainListingUrl } from "../../../lib/game-data";
import { allowsMotion, tierName, tiersIn } from "../state/tiers";

/** EmblemView's props */
export interface EmblemViewProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** each tier's emblem PNG in this folder's listing, by tier */
  emblemUrls: Map<string, string>;
}

/** the emblem stage of the tier in the hash, the tier ladder and the files shown */
export const EmblemView: FunctionComponent<EmblemViewProps> = ({ patch, emblemUrls }) => {
  const shownTiers = tiersIn(emblemUrls.keys());
  const [tier, pickTier] = useHashTier(shownTiers);
  if (!tier) {
    return <NoEmblems />;
  }

  const assetRoot = `/${patchOrLatest(patch)}/plugins/rcp-fe-lol-static-assets/global/default/`;
  const pngUrl = emblemUrls.get(tier) as string;
  // iron has no wings
  const videoUrl =
    tier !== "iron" ? `${assetRoot}videos/ranked/emblem-wings-magic-${tier}.webm` : "";
  return (
    <div class="emblem-view">
      <div class="emblem-view__layout">
        <EmblemStage tier={tier} pngUrl={pngUrl} videoUrl={videoUrl} />
        <TierLadder shownTiers={shownTiers} tier={tier} assetRoot={assetRoot} onPick={pickTier} />
        <EmblemLinks tier={tier} pngUrl={pngUrl} videoUrl={videoUrl} assetRoot={assetRoot} />
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  EmblemView.displayName = "EmblemView";
}

/** the tier in the hash, following its changes, and a pick that puts a tier there */
function useHashTier(shownTiers: string[]) {
  const [tier, setTier] = useState(() => tierFromHash(shownTiers));
  useEffect(() => {
    const onHashChange = () => setTier(tierFromHash(shownTiers));
    addEventListener("hashchange", onHashChange);
    return () => removeEventListener("hashchange", onHashChange);
  }, []);

  const pickTier = (rung: string) => {
    history.replaceState(null, "", `#${rung}`);
    setTier(rung);
  };
  return [tier, pickTier] as const;
}

/** the hash's tier when it is shown, else the first shown tier (none when no tier is) */
function tierFromHash(shownTiers: string[]) {
  const hashTier = location.hash.slice(1);
  return shownTiers.includes(hashTier) ? hashTier : shownTiers[0];
}

/** a folder without the emblems: say so, with the plain listing */
function NoEmblems() {
  return (
    <div class="view-error" role="alert">
      <b>{t("emblem.none")}</b>
      <a class="text-link" href={plainListingUrl()}>
        {t("champion.plain")}
      </a>
    </div>
  );
}

/** EmblemStage's props */
interface EmblemStageProps {
  tier: string;
  pngUrl: string;
  /** the wings video ("" for none) */
  videoUrl: string;
}

/** the tier's emblem, the wings video behind it when motion is allowed, and its name */
function EmblemStage({ tier, pngUrl, videoUrl }: EmblemStageProps) {
  const playsVideo = videoUrl && allowsMotion();
  return (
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
      <img key={pngUrl} src={pngUrl} alt={tierName(t, tier)} />
      {/* emt: lang.css drops the CJK and Thai letter-spacing on the tier name */}
      <span class="emblem-view__tier emt">
        {tierName(t, tier)}
        {playsVideo && <small>{t("emblem.wings")}</small>}
      </span>
    </div>
  );
}

/** TierLadder's props */
interface TierLadderProps {
  shownTiers: string[];
  /** the tier shown */
  tier: string;
  /** the static assets' folder in this patch */
  assetRoot: string;
  onPick: (rung: string) => void;
}

/** the mini crests of older patches are PNG files */
function showPng(crest: HTMLImageElement) {
  if (crest.src.endsWith(".svg")) {
    crest.src = crest.src.replace(/svg$/, "png");
  }
}

/** a mini crest per tier, the shown one selected */
function TierLadder({ shownTiers, tier, assetRoot, onPick }: TierLadderProps) {
  return (
    <div class="emblem-view__ladder" role="listbox" aria-label={t("emblem.title")}>
      {shownTiers.map((rung) => (
        <button
          type="button"
          role="option"
          aria-selected={rung === tier}
          class={`emblem-view__rung${rung === tier ? " is-selected" : ""}`}
          title={tierName(t, rung)}
          aria-label={tierName(t, rung)}
          onClick={() => onPick(rung)}
        >
          <img
            src={`${assetRoot}images/ranked-mini-crests/${rung}.svg`}
            alt=""
            onError={({ currentTarget }) => showPng(currentTarget)}
          />
          <span aria-hidden="true">{tierName(t, rung)}</span>
        </button>
      ))}
    </div>
  );
}

/** EmblemLinks's props */
interface EmblemLinksProps {
  tier: string;
  pngUrl: string;
  /** the wings video ("" for none) */
  videoUrl: string;
  /** the static assets' folder in this patch */
  assetRoot: string;
}

/** links to the files shown: the emblem, its wings video and the mini crests' folder */
function EmblemLinks({ tier, pngUrl, videoUrl, assetRoot }: EmblemLinksProps) {
  return (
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
  );
}
