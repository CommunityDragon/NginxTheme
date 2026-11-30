// The TFT planner in its frame: the set's data in the UI language (or English), the cost filter as
// the frame's tools, and the planner once the data is in.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { ViewError } from "../../../../components/view-error";
import { ViewFrame } from "../../../../components/view-frame";
import { ViewLoading } from "../../../../components/view-loading";
import { t } from "../../../../core/i18n";
import { patchOrLatest } from "../../../../lib/game-data";
import { HttpError, langAttributeOf, riotLocale } from "../../../../lib/localized";
import type { TD } from "../../../../workers/tftplan/protocol";
import { type Cached, load } from "../../state/data";
import { CostTabs } from "../cost-tabs";
import { TeamPlan } from "../team-plan";

export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** shows a short message (the board is full) */
  toast: (m: string) => void;
}

export const TftplanView: FunctionComponent<Props> = ({ patch, toast }) => {
  // Riot's locale for the UI language; en_us (English) where Riot has none, such as Dutch. An older
  // patch can lack the language's file (id_id.json up to 13.1, vi_vn.json up to 12.1): English then,
  // and the subtitle and lang attribute name the file that was read
  const want = riotLocale() || "en_us";
  const [loc, setLoc] = useState(want);
  const [d, setD] = useState<TD | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [cost, setCost] = useState(0);
  useEffect(() => {
    const at = (l: string) => `/${patchOrLatest(patch)}/cdragon/tft/${l}.json`;
    const show = (c: Cached) => setD(c.d);
    load(patch, at(want), show)
      .catch((e) => {
        if (want === "en_us" || !(e instanceof HttpError) || e.status !== 404) throw e;
        setLoc("en_us");
        return load(patch, at("en_us"), show);
      })
      .catch((e) => setErr(e));
  }, []);
  return (
    <ViewFrame
      name="tftplan"
      title={t("tftplan.title")}
      subtitle={d && t("tftplan.sub", { n: d.set, f: `${loc}.json` })}
      tools={d && <CostTabs cost={cost} onChange={setCost} />}
    >
      {d ? (
        <TeamPlan patch={patch} d={d} cost={cost} toast={toast} lang={langAttributeOf(loc)} />
      ) : err ? (
        <ViewError error={err} />
      ) : (
        <ViewLoading />
      )}
    </ViewFrame>
  );
};

if (import.meta.env.MODE === "development") TftplanView.displayName = "TftplanView";
