// Ranked emblem view: the mock's emblem stage (PNG with the animated wings video behind it) and a
// tier ladder of mini crests. Tiers come from the emblem-<tier>.png rows of this folder's listing,
// so it works on any patch that has them; the chosen tier lives in the hash (#gold).
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t, tn } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import { Frame, Ic, P, plain, root, words } from "../champion/kit";
import "./emblem.css";

const TIERS = [
  "iron",
  "bronze",
  "silver",
  "gold",
  "platinum",
  "emerald",
  "diamond",
  "master",
  "grandmaster",
  "challenger",
];
const motion = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;

function View({ patch, have }: { patch: string; have: Map<string, string> }) {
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
        <a class="lnk" href={plain()}>
          {t("champion.plain")}
        </a>
      </div>
    );
  const S = `/${P(patch)}/plugins/rcp-fe-lol-static-assets/global/default/`;
  const png = have.get(tier) as string;
  const vid =
    tier !== "iron" ? `${S}videos/ranked/emblem-wings-magic-${tier}.webm` : "";
  const mv = vid && motion();
  const name = (x: string) => t(`emblem.tier.${x}`);
  return (
    <div class="emc">
      <div class="emw">
        <div class="ems">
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
          <span class="emt">
            {name(tier)}
            {mv && <small>{t("emblem.wings")}</small>}
          </span>
        </div>
        <div class="emlad" role="listbox" aria-label={t("emblem.title")}>
          {list.map((x) => (
            <button
              type="button"
              role="option"
              aria-selected={x === tier}
              class={x === tier ? "on" : ""}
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
        <div class="lk">
          <a class="chip" href={png}>
            <Ic i="link" />
            emblem-{tier}.png
          </a>
          {vid && (
            <a class="chip" href={vid}>
              <Ic i="link" />
              emblem-wings-magic-{tier}.webm
            </a>
          )}
          <a class="chip" href={`${S}images/ranked-mini-crests/`}>
            <Ic i="folder" />
            ranked-mini-crests
          </a>
        </div>
      </div>
    </div>
  );
}

export default async function mount({ route }: IslandCtx) {
  const have = new Map<string, string>();
  for (const a of document.querySelectorAll<HTMLAnchorElement>(
    "#list a[href]",
  )) {
    const m = /(?:^|\/)emblem-(\w+)\.png$/.exec(a.pathname);
    if (m) have.set(m[1].toLowerCase(), a.href);
  }
  const el = root("emblem");
  await words();
  render(
    <Frame
      name="emblem"
      title={t("emblem.title")}
      sub={have.size ? tn("emblem.sub", have.size) : undefined}
    >
      <View patch={route.patch} have={have} />
    </Frame>,
    el,
  );
}
