// The card's Voice tab: a row for the pick line, the ban line and the music sting, those the
// champion has, and the way to all of the picked skin's sounds (extensions/sounds).
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { Icon } from "../../../components/Icon";
import { lolGameDataUrl } from "../../../lib/game-data";
import { soundsUrl } from "../../../lib/sounds-url";
import type { Champion } from "../state/types";
import { VoiceLine } from "./VoiceLine";

/** VoicePanel's props */
export interface VoicePanelProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the champion shown */
  champion: Champion;
  /** the picked skin's id */
  skin: number;
}

/** a row for each voice line the champion has */
export const VoicePanel: FunctionComponent<VoicePanelProps> = ({ patch, champion, skin }) => (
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
    <a class="chip voice-panel__all" href={soundsUrl(patch, champion.alias, skin)}>
      <Icon name="voice" class="sm" />
      {t("champion.vAll")}
    </a>
  </div>
);

if (import.meta.env.MODE === "development") {
  VoicePanel.displayName = "VoicePanel";
}
