// The champion view: a picker from ../champion-summary.json and, for the champion in the hash, the
// card from <id>.json beside it (above it on a phone).
import type { FunctionComponent } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Icon } from "../../../../components/icon";
import { ViewError } from "../../../../components/view-error";
import { ViewFrame } from "../../../../components/view-frame";
import { ViewLoading } from "../../../../components/view-loading";
import { t, tn } from "../../../../core/i18n";
import { lolGameDataUrl } from "../../../../lib/game-data";
import { getLocalized, langAttributeOf } from "../../../../lib/localized";
import { heroArt } from "../../state/hero";
import { usePickScroll } from "../../state/pick-scroll";
import { watchPortraits } from "../../state/portraits";
import { folder, parseHash } from "../../state/route";
import type { Champion, Summary } from "../../state/types";
import { ChampionCard } from "../champion-card";
import { ChampionTile } from "../champion-tile";

export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
}

export const ChampionView: FunctionComponent<Props> = ({ patch }) => {
  const [list, setList] = useState<Summary[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [h, setH] = useState(parseHash);
  const [champ, setChamp] = useState<Champion | null>(null);
  // Riot locale the data came from (the UI language's, else default/ = English)
  const [loc, setLoc] = useState("");
  const lang = loc ? langAttributeOf(loc) : undefined;
  const [cerr, setCerr] = useState<unknown>(null);
  const [q, setQ] = useState("");
  const side = useRef<HTMLDivElement>(null);
  // a deep link holds the grid until its card is in, so the card does not push the grid down as it lands (CLS)
  const boot = useRef(!!h.champion);
  if (champ || cerr || !h.champion) boot.current = false;
  const held = boot.current;

  useEffect(() => {
    getLocalized<Summary[]>(`${folder}../champion-summary.json`)
      .then(([l, at]) => {
        setLoc(at);
        setList(
          l
            .filter((x) => x.id > 0 && !x.alias.includes("_"))
            .sort((a, b) => a.name.localeCompare(b.name, langAttributeOf(at) || window.CD.lang)),
        );
      })
      .catch(setErr);
    const f = () => setH(parseHash());
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);

  useEffect(() => {
    setCerr(null);
    if (!h.champion) {
      setChamp(null);
      return;
    }
    if (champ?.id === h.champion) return;
    let live = true;
    getLocalized<Champion>(`${folder}${h.champion}.json`)
      .then(([c]) => live && setChamp(c))
      .catch((e) => {
        if (!live) return;
        setChamp(null);
        setCerr(e);
      });
    return () => {
      live = false;
    };
  }, [h.champion]);

  // hero: splash of the selected skin, champion name and title
  useEffect(() => {
    if (!champ) return heroArt(null);
    const s = champ.skins.find((x) => x.id === h.skin) || champ.skins[0];
    heroArt({
      src: lolGameDataUrl(patch, s?.splashPath),
      h: champ.name,
      p: champ.title,
      lang,
    });
    // lang: the champion can load before the summary that tells which locale the data is in
  }, [champ, h.skin, lang]);

  // here, after the hero's effect: its own (a phone's second look after a pick) runs after it
  const pick = usePickScroll(side, champ?.id, lang);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return !list || !n
      ? list
      : list.filter((c) => c.name.toLowerCase().includes(n) || c.alias.toLowerCase().includes(n));
  }, [list, q]);

  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const g = grid.current;
    return g ? watchPortraits(g) : undefined;
    // held: the grid mounts only once a deep link's card is in
  }, [shown, held]);

  return (
    <ViewFrame
      name="champion"
      title={t("champion.title")}
      subtitle={list && tn("champion.sub", list.length)}
      tools={
        list && (
          <label class="vfind">
            <Icon name="search" class="sm" />
            <input
              type="search"
              value={q}
              placeholder={t("champion.filter")}
              aria-label={t("champion.filter")}
              onInput={(e) => setQ((e.currentTarget as HTMLInputElement).value)}
            />
          </label>
        )
      }
    >
      {err ? (
        <ViewError error={err} />
      ) : !list || held ? (
        <ViewLoading />
      ) : (
        <div class={`champion-view${h.champion ? " is-picked" : ""}`}>
          <div class="champion-view__side" ref={side}>
            {cerr ? (
              <ViewError error={cerr} />
            ) : champ && champ.id === h.champion ? (
              <ChampionCard patch={patch} champion={champ} skin={h.skin} lang={lang} />
            ) : h.champion ? (
              <ViewLoading />
            ) : (
              <p class="hint champion-view__prompt">{t("champion.pick")}</p>
            )}
          </div>
          <div class="champion-grid" lang={lang} ref={grid}>
            {shown?.length ? (
              shown.map((c) => (
                // keyed: a tile keeps its portrait (set by the loader, not rendered) through filtering
                <ChampionTile
                  key={c.id}
                  patch={patch}
                  champion={c}
                  current={c.id === h.champion}
                  onPick={pick}
                />
              ))
            ) : (
              <p class="hint champion-grid__empty">{t("champion.none")}</p>
            )}
          </div>
        </div>
      )}
    </ViewFrame>
  );
};

if (import.meta.env.MODE === "development") ChampionView.displayName = "ChampionView";
