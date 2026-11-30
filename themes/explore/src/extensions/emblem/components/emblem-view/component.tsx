// The ranked emblem view: the mock's emblem stage (PNG with the animated wings video behind it), a
// tier ladder of mini crests and the files shown. The chosen tier lives in the hash (#gold).
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { Icon } from "../../../../components/icon";
import { t } from "../../../../core/i18n";
import { patchOrLatest, plainListingUrl } from "../../../../lib/game-data";
import { motion, TIERS } from "../../state/tiers";

export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** each tier's emblem PNG in this folder's listing, by tier */
  have: Map<string, string>;
}

export const EmblemView: FunctionComponent<Props> = ({ patch, have }) => {
  const list = TIERS.filter((x) => have.has(x));
  const pick = () => {
    const h = location.hash.slice(1);
    return list.includes(h) ? h : list[0];
  };
  const [tier, setTier] = useState(pick);
  useEffect(() => {
    const f = () => setTier(pick());
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  if (!tier)
    return (
      <div class="vfail" role="alert">
        <b>{t("emblem.none")}</b>
        <a class="lnk" href={plainListingUrl()}>
          {t("champion.plain")}
        </a>
      </div>
    );
  const S = `/${patchOrLatest(patch)}/plugins/rcp-fe-lol-static-assets/global/default/`;
  const png = have.get(tier) as string;
  const vid = tier !== "iron" ? `${S}videos/ranked/emblem-wings-magic-${tier}.webm` : "";
  const mv = vid && motion();
  const name = (x: string) => t(`emblem.tier.${x}`);
  return (
    <div class="emblem-view">
      <div class="emblem-view__layout">
        <div class="emblem-view__stage">
          {mv && (
            <video
              key={vid}
              src={vid}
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
          <img key={png} src={png} alt={name(tier)} />
          {/* emt: lang.css drops the CJK and Thai letter-spacing on the tier name */}
          <span class="emblem-view__tier emt">
            {name(tier)}
            {mv && <small>{t("emblem.wings")}</small>}
          </span>
        </div>
        <div class="emblem-view__ladder" role="listbox" aria-label={t("emblem.title")}>
          {list.map((x) => (
            <button
              type="button"
              role="option"
              aria-selected={x === tier}
              class={`emblem-view__rung${x === tier ? " is-selected" : ""}`}
              title={name(x)}
              aria-label={name(x)}
              onClick={() => {
                history.replaceState(null, "", `#${x}`);
                setTier(x);
              }}
            >
              <img src={`${S}images/ranked-mini-crests/${x}.svg`} alt="" />
              <span aria-hidden="true">{name(x)}</span>
            </button>
          ))}
        </div>
        <div class="emblem-view__links">
          <a class="chip" href={png}>
            <Icon name="link" class="sm" />
            emblem-{tier}.png
          </a>
          {vid && (
            <a class="chip" href={vid}>
              <Icon name="link" class="sm" />
              emblem-wings-magic-{tier}.webm
            </a>
          )}
          <a class="chip" href={`${S}images/ranked-mini-crests/`}>
            <Icon name="folder" class="sm" />
            ranked-mini-crests
          </a>
        </div>
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") EmblemView.displayName = "EmblemView";
