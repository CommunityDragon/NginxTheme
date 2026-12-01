// A playstyle rating out of 3: three segments, the first `value` of them filled.
import type { FunctionComponent } from "preact";

/** SegmentMeter's props */
export interface SegmentMeterProps {
  /** how many of the three are filled */
  value: number;
}

/** three segments, `value` of them filled */
export const SegmentMeter: FunctionComponent<SegmentMeterProps> = ({ value }) => (
  <span class="segment-meter">
    {[1, 2, 3].map((i) => (
      <i class={`segment-meter__segment${i <= value ? " segment-meter__segment--filled" : ""}`} />
    ))}
  </span>
);

if (import.meta.env.MODE === "development") {
  SegmentMeter.displayName = "SegmentMeter";
}
