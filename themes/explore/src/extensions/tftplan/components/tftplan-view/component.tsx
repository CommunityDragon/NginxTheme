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
import type { PlannerData } from "../../../../workers/tftplan/protocol";
import { type Cached, loadPlannerData } from "../../state/data";
import { CostTabs } from "../cost-tabs";
import { TeamPlan } from "../team-plan";

/** TftplanView's props */
export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** shows a short message (the board is full) */
  toast: (message: string) => void;
}

/** the planner in its view frame, once its data is in */
export const TftplanView: FunctionComponent<Props> = ({ patch, toast }) => {
  // Riot's locale for the UI language; en_us (English) where Riot has none, such as Dutch. An older
  // patch can lack the language's file (id_id.json up to 13.1, vi_vn.json up to 12.1): English
  // then, and the subtitle and lang attribute name the file that was read
  const wantedLocale = riotLocale() || "en_us";
  const [locale, setLocale] = useState(wantedLocale);
  const [data, setData] = useState<PlannerData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [cost, setCost] = useState(0);
  useEffect(() => {
    const fileUrl = (fileLocale: string) =>
      `/${patchOrLatest(patch)}/cdragon/tft/${fileLocale}.json`;
    const show = (cached: Cached) => setData(cached.d);
    loadPlannerData(patch, fileUrl(wantedLocale), show)
      .catch((e) => {
        if (wantedLocale === "en_us" || !(e instanceof HttpError) || e.status !== 404) throw e;
        setLocale("en_us");
        return loadPlannerData(patch, fileUrl("en_us"), show);
      })
      .catch((e) => setError(e));
  }, []);
  return (
    <ViewFrame
      name="tftplan"
      title={t("tftplan.title")}
      subtitle={data && t("tftplan.sub", { n: data.set, f: `${locale}.json` })}
      tools={data && <CostTabs cost={cost} onChange={setCost} />}
    >
      {data ? (
        <TeamPlan
          patch={patch}
          data={data}
          cost={cost}
          toast={toast}
          lang={langAttributeOf(locale)}
        />
      ) : error ? (
        <ViewError error={error} />
      ) : (
        <ViewLoading />
      )}
    </ViewFrame>
  );
};

if (import.meta.env.MODE === "development") TftplanView.displayName = "TftplanView";
