// League's view: the champions and everything else that has sounds, one of them in a sheet over them, and the player,
// which stays in sight on the page when the sheet is closed.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { ListFilters } from "../../../components/ListFilters";
import { SkinStrip } from "../../../components/SkinStrip";
import { ThingSheet } from "../../../components/ThingSheet";
import { VersionSelect } from "../../../components/VersionSelect";
import { findOption } from "../../../lib/champion-skins";
import type { Translate } from "../../../lib/dict";
import { sheetOf } from "../../../lib/thing-steps";
import { LISTS, type List } from "../state/address";
import type { Sounds } from "../state/sounds";
import { EventGroups } from "./EventGroups";
import { Notice } from "./Notice";
import { PlayerBar } from "./PlayerBar";
import { SoundNames } from "./SoundNames";
import { SoundsHeader } from "./SoundsHeader";
import { SoundsToolbar } from "./SoundsToolbar";

/** SoundsView's props */
export interface SoundsViewProps {
  t: Translate;
  sounds: Sounds;
}

/** everything in the sheet; a patch without sounds only says so */
export const SoundsView: FunctionComponent<SoundsViewProps> = ({ t, sounds }) => {
  const list = sounds.list.value;
  const { kind, key } = sounds.picks.value;
  const isPlaying = sounds.player.track.value !== null;
  const player = <PlayerBar t={t} player={sounds.player} />;

  return (
    <>
      <KindBar
        kinds={LISTS.map((id) => ({ id, title: t(id) }))}
        shown={list}
        onShow={(id) => sounds.pick({ kind: id as List, key: "" })}
      >
        <VersionSelect label={t("patch")} state={sounds} />
      </KindBar>
      <ListFilters state={sounds} find={t(list === "others" ? "findOther" : "findChampion")} />
      <div key={list} class="view-page">
        <Names t={t} sounds={sounds} />
      </div>
      {!key && isPlaying && player}
      <ThingSheet
        {...sheetOf(sounds)}
        name={t(kind)}
        tools={<VersionSelect label={t("patch")} state={sounds} />}
        footer={player}
      >
        <Sheet t={t} sounds={sounds} />
      </ThingSheet>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SoundsView.displayName = "SoundsView";
}

const isWithout = ({ patchStatus }: Sounds) =>
  patchStatus.value !== "waiting" && patchStatus.value !== "done";

function Names({ t, sounds }: SoundsViewProps) {
  if (isWithout(sounds)) {
    return <Notice t={t} sounds={sounds} status={sounds.patchStatus.value} />;
  }
  const isOthers = sounds.list.value === "others";
  const isEmpty = isOthers && !sounds.isFiltered.value;
  return (
    <SoundNames
      state={sounds}
      shelves={sounds.shelves.value}
      nameOf={t}
      blank={isOthers ? "g_announcers" : "champions"}
      none={t(isEmpty ? "noOthers" : "noList")}
      clear={t("clear")}
    />
  );
}

/** the sounds of a champion's skin or of a bank */
function Sheet({ t, sounds }: SoundsViewProps) {
  if (isWithout(sounds)) {
    return <Notice t={t} sounds={sounds} status={sounds.patchStatus.value} />;
  }
  if (sounds.status.value === "noList") {
    return <Notice t={t} sounds={sounds} status="noList" />;
  }
  const skins = sounds.skins.value;
  const { bank, skin } = sounds.picked.value;

  return (
    <>
      <SoundsHeader t={t} sounds={sounds} />
      {bank === "" && (
        <SkinStrip
          skins={skins?.skins ?? []}
          picked={findOption(skins, skin)}
          numbered={(number) => t("skin", { n: number })}
          onPick={(number) => sounds.change({ skin: number })}
        />
      )}
      <SoundsToolbar t={t} sounds={sounds} />
      <EventGroups t={t} sounds={sounds} />
    </>
  );
}
