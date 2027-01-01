// The champion view: a picker from ../champion-summary.json and, for the champion in the hash, the
// card from <id>.json beside it (above it on a phone).
import type { FunctionComponent, RefObject } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { t, tn } from "../../../api";
import { Icon } from "../../../components/Icon";
import { ViewError } from "../../../components/ViewError";
import { ViewFrame } from "../../../components/ViewFrame";
import { ViewLoading } from "../../../components/ViewLoading";
import { asPlayersSay } from "../../../lib/champion-list";
import { lolGameDataUrl } from "../../../lib/game-data";
import { getLocalized, langAttributeOf } from "../../../lib/localized";
import { heroArt } from "../state/hero";
import { usePickScroll } from "../state/pick-scroll";
import { watchPortraits } from "../state/portraits";
import { folder, parseHash } from "../state/route";
import type { Champion, Summary } from "../state/types";
import { ChampionCard } from "./ChampionCard";
import { ChampionTile } from "./ChampionTile";

/** ChampionView's props */
export interface ChampionViewProps {
  /** the page's patch ("" outside one) */
  patch: string;
}

/** the champion and skin ids in the hash */
type Hash = ReturnType<typeof parseHash>;

/** the picker with its filter, and the card for the champion in the hash */
export const ChampionView: FunctionComponent<ChampionViewProps> = ({ patch }) => {
  const { champions, locale, loadError } = useSummaries();
  const hash = useHash();
  const { champion, cardError } = useChampionCard(hash.champion);
  const lang = locale ? langAttributeOf(locale) : undefined;
  const held = useDeepLinkHold(hash.champion, champion, cardError);
  const [filter, setFilter] = useState("");
  const side = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  useChampionHero({ patch, champion, skin: hash.skin, lang });
  // here, after the hero's effect: its own (a phone's second look after a pick) runs after it
  const onPick = usePickScroll(side, champion?.id, lang);
  const shown = useMemo(() => matchingChampions(champions, filter), [champions, filter]);
  usePortraits(grid, shown, held);

  return (
    <ViewFrame
      name="champion"
      title={t("champion.title")}
      subtitle={champions && tn("champion.sub", champions.length)}
      tools={champions && <FilterField filter={filter} onFilter={setFilter} />}
    >
      {loadError ? (
        <ViewError error={loadError} />
      ) : (
        <ChampionPicker
          isLoading={!champions || held}
          patch={patch}
          hash={hash}
          champion={champion}
          cardError={cardError}
          shown={shown}
          lang={lang}
          side={side}
          grid={grid}
          onPick={onPick}
        />
      )}
    </ViewFrame>
  );
};

if (import.meta.env.MODE === "development") {
  ChampionView.displayName = "ChampionView";
}

/** the picker's rows from champion-summary.json, sorted by name, and the Riot locale they came
 *  from (the UI language's, else default/ = English) */
function useSummaries() {
  const [champions, setChampions] = useState<Summary[] | null>(null);
  const [locale, setLocale] = useState("");
  const [loadError, setLoadError] = useState<unknown>(null);
  useEffect(() => {
    getLocalized<Summary[]>(`${folder}../champion-summary.json`)
      .then(([rows, dataLocale]) => {
        setLocale(dataLocale);
        setChampions(pickableByName(rows, dataLocale));
      })
      .catch(setLoadError);
  }, []);
  return { champions, locale, loadError };
}

/** the real champions (no ids below 1, no aliases with "_"), sorted by name in the data's
 *  language */
function pickableByName(rows: Summary[], dataLocale: string) {
  return rows
    .filter((row) => row.id > 0 && !row.alias.includes("_"))
    .map((row) => ({ ...row, name: asPlayersSay(dataLocale, row.name, row.description)[0] }))
    .sort((a, b) => a.name.localeCompare(b.name, langAttributeOf(dataLocale) || window.CD.lang));
}

/** the champion and skin in the hash, following its changes */
function useHash() {
  const [hash, setHash] = useState(parseHash);
  useEffect(() => {
    const onHashChange = () => setHash(parseHash());
    addEventListener("hashchange", onHashChange);
    return () => removeEventListener("hashchange", onHashChange);
  }, []);
  return hash;
}

/** the <id>.json of the champion in the hash (0: none), or the error loading it */
function useChampionCard(championId: number) {
  const [champion, setChampion] = useState<Champion | null>(null);
  const [cardError, setCardError] = useState<unknown>(null);
  useEffect(() => {
    setCardError(null);
    if (championId === 0) {
      setChampion(null);
      return;
    }
    if (champion?.id === championId) {
      return;
    }

    let live = true;
    getLocalized<Champion>(`${folder}${championId}.json`)
      .then(([loaded, dataLocale]) => {
        if (live) {
          const [name, title] = asPlayersSay(dataLocale, loaded.name, loaded.title);
          setChampion({ ...loaded, name, title });
        }
      })
      .catch((e) => {
        if (!live) {
          return;
        }
        setChampion(null);
        setCardError(e);
      });
    return () => {
      live = false;
    };
  }, [championId]);
  return { champion, cardError };
}

/** a deep link holds the grid until its card is in, so the card does not push the grid down as
 *  it lands (CLS); returns whether it still holds */
function useDeepLinkHold(championId: number, champion: Champion | null, cardError: unknown) {
  const deepLinkPending = useRef(championId !== 0);
  if (champion || cardError || championId === 0) {
    deepLinkPending.current = false;
  }
  return deepLinkPending.current;
}

/** what the hero shows for the card */
interface HeroChoice {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the champion shown, or null for the site's own hero */
  champion: Champion | null;
  /** the skin id in the hash (none or unknown: the first skin) */
  skin: number;
  /** the data's language when it is not the page's */
  lang?: string;
}

/** hero: splash of the selected skin, champion name and title */
function useChampionHero({ patch, champion, skin, lang }: HeroChoice) {
  useEffect(() => {
    if (!champion) {
      return heroArt(null);
    }
    const selected = champion.skins.find((candidate) => candidate.id === skin) || champion.skins[0];
    heroArt({
      src: lolGameDataUrl(patch, selected?.splashPath),
      heading: champion.name,
      line: champion.title,
      lang,
    });
    // lang: the champion can load before the summary that tells which locale the data is in
  }, [champion, skin, lang]);
}

/** the champions whose name or alias holds the filter; all of them for an empty filter */
function matchingChampions(champions: Summary[] | null, filter: string) {
  const needle = filter.trim().toLowerCase();
  if (!champions || !needle) {
    return champions;
  }
  return champions.filter(
    (summary) =>
      summary.name.toLowerCase().includes(needle) || summary.alias.toLowerCase().includes(needle),
  );
}

/** loads the grid's portraits as they near the screen */
function usePortraits(grid: RefObject<HTMLDivElement>, shown: Summary[] | null, isHeld: boolean) {
  useEffect(() => {
    const gridElement = grid.current;
    return gridElement ? watchPortraits(gridElement) : undefined;
    // isHeld: the grid mounts only once a deep link's card is in
  }, [shown, isHeld]);
}

/** the filter box on the right of the tabs */
function FilterField({ filter, onFilter }: { filter: string; onFilter: (text: string) => void }) {
  return (
    <label class="view-frame__find">
      <Icon name="search" class="sm" />
      <input
        type="search"
        value={filter}
        placeholder={t("champion.filter")}
        aria-label={t("champion.filter")}
        onInput={(e) => onFilter((e.currentTarget as HTMLInputElement).value)}
      />
    </label>
  );
}

/** ChampionPicker's props */
interface ChampionPickerProps {
  /** the summary is still loading, or a deep link holds the grid */
  isLoading: boolean;
  patch: string;
  hash: Hash;
  champion: Champion | null;
  cardError: unknown;
  /** the champions the filter matches */
  shown: Summary[] | null;
  lang?: string;
  /** the card's column */
  side: RefObject<HTMLDivElement>;
  grid: RefObject<HTMLDivElement>;
  onPick: (name: string) => void;
}

/** the card's column beside the grid of champions */
function ChampionPicker({
  isLoading,
  patch,
  hash,
  champion,
  cardError,
  shown,
  lang,
  side,
  grid,
  onPick,
}: ChampionPickerProps) {
  if (isLoading) {
    return <ViewLoading />;
  }
  return (
    <div class={`champion-view${hash.champion ? " is-picked" : ""}`}>
      <div class="champion-view__side" ref={side}>
        <CardColumn
          patch={patch}
          hash={hash}
          champion={champion}
          cardError={cardError}
          lang={lang}
        />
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
  );
}

/** CardColumn's props */
interface CardColumnProps {
  patch: string;
  hash: Hash;
  champion: Champion | null;
  cardError: unknown;
  lang?: string;
}

/** the hash's champion's card, its error, its loading, or a prompt to pick one */
function CardColumn({ patch, hash, champion, cardError, lang }: CardColumnProps) {
  if (cardError) {
    return <ViewError error={cardError} />;
  }
  if (champion && champion.id === hash.champion) {
    return <ChampionCard patch={patch} champion={champion} skin={hash.skin} lang={lang} />;
  }
  if (hash.champion) {
    return <ViewLoading />;
  }
  return <p class="hint champion-view__prompt">{t("champion.pick")}</p>;
}
