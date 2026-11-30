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

/** ChampionView's props */
export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
}

/** the picker with its filter, and the card for the champion in the hash */
export const ChampionView: FunctionComponent<Props> = ({ patch }) => {
  const [champions, setChampions] = useState<Summary[] | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [hash, setHash] = useState(parseHash);
  const [champion, setChampion] = useState<Champion | null>(null);
  // Riot locale the data came from (the UI language's, else default/ = English)
  const [locale, setLocale] = useState("");
  const lang = locale ? langAttributeOf(locale) : undefined;
  const [cardError, setCardError] = useState<unknown>(null);
  const [filter, setFilter] = useState("");
  const side = useRef<HTMLDivElement>(null);
  // a deep link holds the grid until its card is in, so the card does not push the grid down as
  // it lands (CLS)
  const deepLinkPending = useRef(!!hash.champion);
  if (champion || cardError || !hash.champion) deepLinkPending.current = false;
  const held = deepLinkPending.current;

  useEffect(() => {
    getLocalized<Summary[]>(`${folder}../champion-summary.json`)
      .then(([rows, dataLocale]) => {
        setLocale(dataLocale);
        setChampions(
          rows
            .filter((row) => row.id > 0 && !row.alias.includes("_"))
            .sort((a, b) =>
              a.name.localeCompare(b.name, langAttributeOf(dataLocale) || window.CD.lang),
            ),
        );
      })
      .catch(setLoadError);
    const onHashChange = () => setHash(parseHash());
    addEventListener("hashchange", onHashChange);
    return () => removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    setCardError(null);
    if (!hash.champion) {
      setChampion(null);
      return;
    }
    if (champion?.id === hash.champion) return;
    let live = true;
    getLocalized<Champion>(`${folder}${hash.champion}.json`)
      .then(([loaded]) => live && setChampion(loaded))
      .catch((e) => {
        if (!live) return;
        setChampion(null);
        setCardError(e);
      });
    return () => {
      live = false;
    };
  }, [hash.champion]);

  // hero: splash of the selected skin, champion name and title
  useEffect(() => {
    if (!champion) return heroArt(null);
    const skin =
      champion.skins.find((candidate) => candidate.id === hash.skin) || champion.skins[0];
    heroArt({
      src: lolGameDataUrl(patch, skin?.splashPath),
      heading: champion.name,
      line: champion.title,
      lang,
    });
    // lang: the champion can load before the summary that tells which locale the data is in
  }, [champion, hash.skin, lang]);

  // here, after the hero's effect: its own (a phone's second look after a pick) runs after it
  const onPick = usePickScroll(side, champion?.id, lang);

  const shown = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return !champions || !needle
      ? champions
      : champions.filter(
          (summary) =>
            summary.name.toLowerCase().includes(needle) ||
            summary.alias.toLowerCase().includes(needle),
        );
  }, [champions, filter]);

  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const gridElement = grid.current;
    return gridElement ? watchPortraits(gridElement) : undefined;
    // held: the grid mounts only once a deep link's card is in
  }, [shown, held]);

  return (
    <ViewFrame
      name="champion"
      title={t("champion.title")}
      subtitle={champions && tn("champion.sub", champions.length)}
      tools={
        champions && (
          <label class="view-frame__find">
            <Icon name="search" class="sm" />
            <input
              type="search"
              value={filter}
              placeholder={t("champion.filter")}
              aria-label={t("champion.filter")}
              onInput={(e) => setFilter((e.currentTarget as HTMLInputElement).value)}
            />
          </label>
        )
      }
    >
      {loadError ? (
        <ViewError error={loadError} />
      ) : !champions || held ? (
        <ViewLoading />
      ) : (
        <div class={`champion-view${hash.champion ? " is-picked" : ""}`}>
          <div class="champion-view__side" ref={side}>
            {cardError ? (
              <ViewError error={cardError} />
            ) : champion && champion.id === hash.champion ? (
              <ChampionCard patch={patch} champion={champion} skin={hash.skin} lang={lang} />
            ) : hash.champion ? (
              <ViewLoading />
            ) : (
              <p class="hint champion-view__prompt">{t("champion.pick")}</p>
            )}
          </div>
          <div class="champion-grid" lang={lang} ref={grid}>
            {shown?.length ? (
              shown.map((summary) => (
                // keyed: a tile keeps its portrait (set by the loader, not rendered) through
                // filtering
                <ChampionTile
                  key={summary.id}
                  patch={patch}
                  champion={summary}
                  current={summary.id === hash.champion}
                  onPick={onPick}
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
