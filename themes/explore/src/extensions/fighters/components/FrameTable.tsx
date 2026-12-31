// The frame data of a fighter in a table: when each attack hits, for how much, and who can act first after it.
import type { FunctionComponent } from "preact";
import { useMemo, useState } from "preact/hooks";
import { t as coreText } from "../../../api";
import { CopyButton } from "../../../components/CopyButton";
import { NumberTable } from "../../../components/NumberTable";
import type { Translate } from "../../../lib/dict";
import { sortedBy } from "../../../lib/number-table";
import { tableText } from "../../../lib/table-text";
import type { Fighter } from "../state/files";
import { frameColumns, thingOf } from "../state/frame-table";
import { type Attack, frameRows } from "../state/frames";

/** FrameTable's props */
export interface FrameTableProps {
  t: Translate;
  fighter: Fighter;
  attacks: Attack[];
}

/** as the game has them, until somebody sorts by a number */
const START = { id: "", isMostFirst: false };

/** nothing for a fighter without any */
export const FrameTable: FunctionComponent<FrameTableProps> = ({ t, fighter, attacks }) => {
  const [order, setOrder] = useState(START);
  const columns = useMemo(() => frameColumns(t), [t]);
  const things = useMemo(
    () => frameRows(fighter, attacks).map((row, place) => thingOf(t, row, place)),
    [t, fighter, attacks],
  );
  if (things.length === 0) {
    return null;
  }

  const sorted = sortedBy(columns, things, order);
  return (
    <section class="numbers-group">
      <h3>
        {t("frames")}
        <span class="num">{things.length}</span>
      </h3>
      <div class="number-tools">
        <CopyButton
          text={() => tableText(t("input"), columns, sorted)}
          label={coreText("list.copyTable")}
          look="chip"
        />
      </div>
      <NumberTable
        words={{ name: t("input") }}
        columns={columns}
        things={sorted}
        order={order}
        onOrder={setOrder}
        look="is-frames"
      />
      <p class="about-text is-small">{t("framesAbout")}</p>
      {things.some(({ attack }) => attack.isFollowUp) && (
        <p class="about-text is-small">{`* ${t("framesFollowUp")}`}</p>
      )}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  FrameTable.displayName = "FrameTable";
}
