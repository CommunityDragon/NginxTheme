// The card's Stats tab: the champion's playstyle ratings, and its difficulty on a row of its own.
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import type { Champion } from "../../state/types";
import { SegmentMeter } from "../segment-meter";

export interface Props {
  /** the champion shown */
  champion: Champion;
}

export const PlaystylePanel: FunctionComponent<Props> = ({ champion }) => {
  const ps = champion.playstyleInfo || {};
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
        ).map(([k, l]) => (
          <div>
            <SegmentMeter value={ps[k] || 0} />
            {t(`champion.${l}`)}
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

if (import.meta.env.MODE === "development") PlaystylePanel.displayName = "PlaystylePanel";
