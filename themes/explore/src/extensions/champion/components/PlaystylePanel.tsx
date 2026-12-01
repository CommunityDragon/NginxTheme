// The card's Stats tab: the champion's playstyle ratings, and its difficulty on a row of its own.
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import type { Champion } from "../state/types";
import { SegmentMeter } from "./SegmentMeter";

/** PlaystylePanel's props */
export interface PlaystylePanelProps {
  /** the champion shown */
  champion: Champion;
}

/** the playstyle ratings and the difficulty */
export const PlaystylePanel: FunctionComponent<PlaystylePanelProps> = ({ champion }) => {
  const ratings = champion.playstyleInfo || {};
  return (
    <>
      <div class="playstyle-panel__meters">
        {(
          [
            ["damage", "dmg"],
            ["durability", "tough"],
            ["crowdControl", "cc"],
            ["mobility", "mob"],
            ["utility", "util"],
          ] as const
        ).map(([field, labelKey]) => (
          <div>
            <SegmentMeter value={ratings[field] || 0} />
            {t(`champion.${labelKey}`)}
          </div>
        ))}
      </div>
      {champion.tacticalInfo && (
        <div class="playstyle-panel__meters">
          <div>
            <SegmentMeter value={champion.tacticalInfo.difficulty} />
            {t("champion.diff")}
          </div>
        </div>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  PlaystylePanel.displayName = "PlaystylePanel";
}
