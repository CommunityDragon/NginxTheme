// The view of a game with lists of its sounds: their names by group, one of them in a sheet over them, and the player,
// which stays in sight on the page when the sheet is closed.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { KindBar } from "../../../components/KindBar";
import { ListFilters } from "../../../components/ListFilters";
import { ListNotice } from "../../../components/ListNotice";
import { NoMatch } from "../../../components/NoMatch";
import { SkinStrip } from "../../../components/SkinStrip";
import { ThingSheet } from "../../../components/ThingSheet";
import { VersionSelect } from "../../../components/VersionSelect";
import type { Translate } from "../../../lib/dict";
import { sheetOf } from "../../../lib/thing-steps";
import { hasPictures } from "../../../lib/valorant";
import type { Catalog } from "../state/catalog";
import { CatalogHeader } from "./CatalogHeader";
import { CatalogNames, WithoutSounds } from "./CatalogNames";
import { CatalogToolbar } from "./CatalogToolbar";
import { PlayerBar } from "./PlayerBar";
import { SoundGroups } from "./SoundGroups";

/** CatalogView's props */
export interface CatalogViewProps {
  t: Translate;
  catalog: Catalog;
}

/** everything in the sheet */
export const CatalogView: FunctionComponent<CatalogViewProps> = ({ t, catalog }) => {
  const group = catalog.shownGroup.value;
  const { key, kind } = catalog.picks.value;
  const isPlaying = catalog.player.track.value !== null;
  return (
    <>
      <KindBar
        kinds={catalog.groupNames.value.map((id) => ({ id, title: t(`g_${id}`) }))}
        shown={group}
        onShow={(id) => catalog.pick({ kind: id, key: "" })}
      >
        <VersionSelect label={t("version")} state={catalog} />
      </KindBar>
      <ListFilters state={catalog} find={t("findList")} />
      <div key={group} class="view-page">
        <CatalogNames t={t} catalog={catalog} />
      </div>
      {!key && isPlaying && <Player t={t} catalog={catalog} />}
      <ThingSheet
        {...sheetOf(catalog)}
        page={key}
        name={kind || group ? t(`g_${kind || group}`) : ""}
        tools={<VersionSelect label={t("version")} state={catalog} />}
        footer={<Player t={t} catalog={catalog} />}
      >
        <div class={catalog.isWeapon.value ? "sounds-weapon" : undefined}>
          <Notice t={t} catalog={catalog}>
            <CatalogHeader t={t} catalog={catalog} />
            {/* whether it has skins is not known before */}
            {catalog.entry.value && (
              <>
                <Skins t={t} catalog={catalog} />
                <CatalogToolbar t={t} catalog={catalog} />
                <Sounds t={t} catalog={catalog} />
              </>
            )}
          </Notice>
        </div>
      </ThingSheet>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  CatalogView.displayName = "CatalogView";
}

/** of the list that was opened last */
function Player({ t, catalog }: CatalogViewProps) {
  return (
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
  );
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
      onPick={(number) => catalog.pickFilter("skin", skins[number].id)}
    />
  );
}

/** the cards, or why there are none */
function Sounds({ t, catalog }: CatalogViewProps) {
  const box = useRef<HTMLDivElement>(null);
  const isThere = catalog.list.value !== undefined;
  // a link can lead to one line of hundreds
  useLayoutEffect(() => {
    if (isThere && catalog.picked.peek().line) {
      box.current?.querySelector(".is-current")?.scrollIntoView({ block: "center" });
    }
  }, [isThere]);

  const groups = catalog.groups.value;
  if (!isThere) {
    return <SoundGroups t={t} player={catalog.player} />;
  }
  if (groups.length === 0 && catalog.isNarrowed.value) {
    return (
      <NoMatch
        text={t("noFit")}
        clear={t("clear")}
        onClear={() => catalog.change({ moment: "", about: "", text: "" })}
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

/** the page of a list, or why there is none */
const Notice: FunctionComponent<CatalogViewProps> = ({ t, catalog, children }) => {
  if (catalog.isWithout.value) {
    return <WithoutSounds t={t} catalog={catalog} />;
  }
  const group = catalog.shownGroup.value;
  return (
    <ListNotice
      state={catalog}
      failed={t("failed")}
      again={t("again")}
      missing={t("noList")}
      list={{ kind: group, name: t(`g_${group}`) }}
    >
      {children}
    </ListNotice>
  );
};
