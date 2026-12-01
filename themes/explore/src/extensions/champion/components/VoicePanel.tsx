// The card's Voice tab: a row for the pick line, the ban line and the music sting, those the
// champion has.
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import { lolGameDataUrl } from "../../../lib/game-data";
import type { Champion } from "../state/types";
import { VoiceLine } from "./VoiceLine";

/** VoicePanel's props */
export interface VoicePanelProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the champion shown */
  champion: Champion;
}

/** a row for each voice line the champion has */
export const VoicePanel: FunctionComponent<VoicePanelProps> = ({ patch, champion }) => (
  <div class="voice-panel">
    {(
      [
        [champion.chooseVoPath, "vPick"],
        [champion.banVoPath, "vBan"],
        [champion.stingerSfxPath, "vSfx"],
      ] as const
    )
      .filter(([path]) => path)
      .map(([path, labelKey]) => (
        <VoiceLine
          url={lolGameDataUrl(patch, path)}
          label={t(`champion.${labelKey}`)}
          file={(path || "").split("/").slice(-2).join("/")}
        />
      ))}
  </div>
);

if (import.meta.env.MODE === "development") {
  VoicePanel.displayName = "VoicePanel";
}
