// The main column for a game with lists: whose sounds, which of them, the sounds by moment, and the player.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { NoMatch } from "../../../components/NoMatch";
import { SkinStrip } from "../../../components/SkinStrip";
import type { Translate } from "../../../lib/dict";
import { hasPictures } from "../../../lib/valorant";
import type { Catalog, CatalogStatus } from "../state/catalog";
import { CatalogHeader } from "./CatalogHeader";
import { CatalogPicker } from "./CatalogPicker";
import { CatalogToolbar } from "./CatalogToolbar";
import { PlayerBar } from "./PlayerBar";
import { SoundGroups } from "./SoundGroups";

/** CatalogView's props */
export interface CatalogViewProps {
  t: Translate;
  catalog: Catalog;
}

/** everything in #center; the page of a list slides away for the next one, the player stays */
export const CatalogView: FunctionComponent<CatalogViewProps> = ({ t, catalog }) => {
  const status = catalog.status.value;
  const isWithoutList = status === "noVersion" || status === "noList";
  if (isWithoutList || (status === "failed" && !catalog.names.value)) {
    return (
      <>
        <Notice t={t} catalog={catalog} status={status} />
        <CatalogPicker t={t} catalog={catalog} />
      </>
    );
  }
  return (
    <>
      <div
        key={catalog.picks.value.key}
        class={catalog.isWeapon.value ? "view-page sounds-weapon" : "view-page"}
      >
        <CatalogHeader t={t} catalog={catalog} />
        <Skins t={t} catalog={catalog} />
        <CatalogToolbar t={t} catalog={catalog} />
        <Sounds t={t} catalog={catalog} />
      </div>
      <PlayerBar t={t} player={catalog.player} onSave={catalog.saving.saveTrack}>
        <button
          type="button"
          class="sounds-player__option"
          disabled={!catalog.player.track.value}
          aria-label={t("copyLink")}
          title={t("copyLink")}
          onClick={catalog.copyLink}
        >
          <svg class="i" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M10 14a4 4 0 0 0 6 0l3-3a4.2 4.2 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4.2 4.2 0 0 0 6 6l1-1" />
          </svg>
        </button>
      </PlayerBar>
      <CatalogPicker t={t} catalog={catalog} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  CatalogView.displayName = "CatalogView";
}

/** Weapons and fighters have skins with sounds of their own. */
function Skins({ t, catalog }: CatalogViewProps) {
  const skins = catalog.skins.value;
  const { id = "" } = catalog.entry.value ?? {};
  if (catalog.isWeapon.value) {
    if (!hasPictures(catalog.version)) {
      return null;
    }
  } else {
    const all = catalog.names.value?.skinsOf?.(id) ?? [];
    if (all.length < 2 || (catalog.list.value && skins.length < 2)) {
      return null;
    }
  }

  const options = skins.map(({ name, picture = "" }, number) => ({
    number,
    name,
    tile: picture,
    chromas: [],
  }));
  return (
    <SkinStrip
      skins={options}
      picked={options[skins.findIndex(({ id }) => id === catalog.skin.value)]}
      numbered={(number) => t("skin", { n: number })}
      onPick={(number) => catalog.pickFilter("skin", [skins[number].id])}
    />
  );
}

/** the cards, or why there are none */
function Sounds({ t, catalog }: CatalogViewProps) {
  const box = useRef<HTMLDivElement>(null);
  const isThere = catalog.list.value !== undefined;
  // a link can lead to one line of hundreds
  useLayoutEffect(() => {
    if (isThere && catalog.part.peek()) {
      box.current?.querySelector(".is-current")?.scrollIntoView({ block: "center" });
    }
  }, [isThere]);

  const status = catalog.status.value;
  const groups = catalog.groups.value;
  if (status === "waiting") {
    return <SoundGroups t={t} player={catalog.player} />;
  }
  if (status !== "done") {
    return <Notice t={t} catalog={catalog} status={status} />;
  }
  if (groups.length === 0 && catalog.isFiltered.value) {
    return (
      <NoMatch
        text={t("noFit")}
        clear={t("clear")}
        onClear={() => {
          catalog.pickFilter("moment", []);
          catalog.pickFilter("about", []);
          catalog.type("");
        }}
      />
    );
  }
  return (
    <div ref={box}>
      {groups.length === 0 ? (
        <p class="empty sounds-notice">{t(catalog.isEffect.value ? "noEffects" : "noLanguage")}</p>
      ) : (
        <SoundGroups
          t={t}
          player={catalog.player}
          groups={groups}
          inColumns
          isEffect={catalog.isEffect.value || catalog.isLong.value}
        />
      )}
    </div>
  );
}

/** the texts of what can be missing */
const REASONS: Partial<Record<CatalogStatus, string>> = {
  noVersion: "noVersion",
  noList: "noList",
};

function Notice({ t, catalog, status }: CatalogViewProps & { status: CatalogStatus }) {
  const [game] = catalog.version.split("/");
  return (
    <div class="empty sounds-notice" role="status">
      <p>{t(REASONS[status] ?? "failed")}</p>
      {status === "noVersion" && (
        <a class="btn" href={`/${game}/latest/${window.location.search}`}>
          {t("onLatest")}
        </a>
      )}
      {status === "noList" && (
        <button type="button" class="btn" onClick={catalog.openPicker}>
          {t("findList")}
        </button>
      )}
      {status === "failed" && (
        <button type="button" class="btn" onClick={catalog.again}>
          {t("again")}
        </button>
      )}
    </div>
  );
}
