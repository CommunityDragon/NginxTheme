// The compare page: which file and which patches, and what is different.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Compare as State } from "../state/compare";
import { mediaOf } from "../state/kinds";
import { CompareHeader } from "./CompareHeader";
import { FileHistory } from "./FileHistory";
import { Groups } from "./Groups";
import { Hunks } from "./Hunks";
import { MediaPair } from "./MediaPair";
import { Notice } from "./Notice";

/** Compare's props */
export interface CompareProps {
  t: Translate;
  compare: State;
}

/** the header stays while the patches are switched */
export const Compare: FunctionComponent<CompareProps> = ({ t, compare }) => (
  <div class="compare">
    <CompareHeader t={t} compare={compare} />
    <FileHistory t={t} compare={compare} />
    <Differences t={t} compare={compare} />
  </div>
);

if (import.meta.env.MODE === "development") {
  Compare.displayName = "Compare";
}

/** a sentence when there is nothing to compare, else the differences as the kind of file asks for */
function Differences({ t, compare }: CompareProps) {
  const comparison = compare.comparison.value;
  const media = mediaOf(compare.file.value);
  if (!comparison) {
    return <Notice t={t} compare={compare} />;
  }
  return (
    <>
      <Notice t={t} compare={compare} />
      {media && <MediaPair t={t} compare={compare} media={media} />}
      {comparison.groups && <Groups t={t} groups={comparison.groups} word={compare.filter.value} />}
      {comparison.hunks && <Hunks t={t} hunks={comparison.hunks} word={compare.filter.value} />}
    </>
  );
}
