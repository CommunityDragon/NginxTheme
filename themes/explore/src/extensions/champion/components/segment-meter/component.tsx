// A playstyle rating out of 3: three segments, the first `value` of them filled.
import type { FunctionComponent } from "preact";

export interface Props {
  /** how many of the three are filled */
  value: number;
}

export const SegmentMeter: FunctionComponent<Props> = ({ value }) => (
  <span class="segment-meter">
    {[1, 2, 3].map((i) => (
      <i class={`segment-meter__segment${i <= value ? " segment-meter__segment--filled" : ""}`} />
    ))}
  </span>
);

if (import.meta.env.MODE === "development") SegmentMeter.displayName = "SegmentMeter";
