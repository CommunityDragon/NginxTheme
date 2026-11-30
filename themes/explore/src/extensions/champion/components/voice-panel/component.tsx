// The card's Voice tab: a row for the pick line, the ban line and the music sting, those the
// champion has.
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import { lolGameDataUrl } from "../../../../lib/game-data";
import type { Champion } from "../../state/types";
import { VoiceLine } from "../voice-line";

export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the champion shown */
  champion: Champion;
}

export const VoicePanel: FunctionComponent<Props> = ({ patch, champion }) => (
  <div class="voice-panel">
    {(
      [
        [champion.chooseVoPath, "vPick"],
        [champion.banVoPath, "vBan"],
        [champion.stingerSfxPath, "vSfx"],
      ] as const
    )
      .filter(([u]) => u)
      .map(([u, l]) => (
        <VoiceLine
          url={lolGameDataUrl(patch, u)}
          label={t(`champion.${l}`)}
          file={(u || "").split("/").slice(-2).join("/")}
        />
      ))}
  </div>
);

if (import.meta.env.MODE === "development") VoicePanel.displayName = "VoicePanel";
