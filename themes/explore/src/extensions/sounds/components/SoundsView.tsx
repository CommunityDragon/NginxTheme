// The view's main column: whose sounds, which of them, the sounds by moment, and the player.
import type { FunctionComponent } from "preact";
import { SkinStrip } from "../../../components/SkinStrip";
import { findOption } from "../../../lib/champion-skins";
import type { Translate } from "../../../lib/dict";
import type { Sounds } from "../state/sounds";
import { EventGroups } from "./EventGroups";
import { PlayerBar } from "./PlayerBar";
import { SoundsHeader } from "./SoundsHeader";
import { SoundsToolbar } from "./SoundsToolbar";

/** SoundsView's props */
export interface SoundsViewProps {
  t: Translate;
  sounds: Sounds;
}

/** everything in #center; a patch without sounds only says so */
export const SoundsView: FunctionComponent<SoundsViewProps> = ({ t, sounds }) => {
  if (sounds.status.value === "noPatch") {
    return <EventGroups t={t} sounds={sounds} />;
  }
  const skins = sounds.skins.value;
  return (
    <>
      <SoundsHeader t={t} sounds={sounds} />
      {sounds.picks.value.bank === "" && (
        <SkinStrip
          skins={skins?.skins ?? []}
          picked={findOption(skins, sounds.picks.value.skin)}
          numbered={(number) => t("skin", { n: number })}
          onPick={(skin) => sounds.pick({ skin })}
        />
      )}
      <SoundsToolbar t={t} sounds={sounds} />
      <EventGroups t={t} sounds={sounds} />
      <PlayerBar t={t} player={sounds.player} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SoundsView.displayName = "SoundsView";
}
