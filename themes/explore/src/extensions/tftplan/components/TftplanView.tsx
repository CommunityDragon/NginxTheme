// The TFT planner in its frame: the set's data in the UI language (or English), the cost filter as
// the frame's tools, and the planner once the data is in.
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../../api";
import { ViewError } from "../../../components/ViewError";
import { ViewFrame } from "../../../components/ViewFrame";
import { ViewLoading } from "../../../components/ViewLoading";
import { patchOrLatest } from "../../../lib/game-data";
import { HttpError } from "../../../lib/http-error";
import { langAttributeOf, riotLocale } from "../../../lib/localized";
import type { PlannerData } from "../../../workers/tftplan/protocol";
import { type Cached, loadPlannerData } from "../state/data";
import { CostTabs } from "./CostTabs";
import { TeamPlan } from "./TeamPlan";

/** TftplanView's props */
export interface TftplanViewProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** shows a short message (the board is full) */
  toast: (message: string) => void;
}

/** the planner in its view frame, once its data is in */
export const TftplanView: FunctionComponent<TftplanViewProps> = ({ patch, toast }) => {
  const { locale, data, error } = usePlannerData(patch);
  const [cost, setCost] = useState(0);

  return (
    <ViewFrame
      name="tftplan"
      title={t("tftplan.title")}
      subtitle={data && t("tftplan.sub", { n: data.set, f: `${locale}.json` })}
      tools={data && <CostTabs costs={costsIn(data)} cost={cost} onChange={setCost} />}
    >
      <PlannerBody
        patch={patch}
        data={data}
        error={error}
        cost={cost}
        toast={toast}
        locale={locale}
      />
    </ViewFrame>
  );
};

if (import.meta.env.MODE === "development") {
  TftplanView.displayName = "TftplanView";
}

/** the set's data, the locale of the file it came from, or the error loading it */
function usePlannerData(patch: string) {
  // Riot's locale for the UI language; en_us (English) where Riot has none, such as Dutch. An older
  // patch can lack the language's file (id_id.json up to 13.1, vi_vn.json up to 12.1): English
  // then, and the subtitle and lang attribute name the file that was read
  const wantedLocale = riotLocale() || "en_us";
  const [locale, setLocale] = useState(wantedLocale);
  const [data, setData] = useState<PlannerData | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const show = (cached: Cached) => setData(cached.d);
    loadPlannerData(patch, plannerFileUrl(patch, wantedLocale), show)
      .catch((e) => {
        const isMissingTranslation =
          wantedLocale !== "en_us" && e instanceof HttpError && e.status === 404;
        if (!isMissingTranslation) {
          throw e;
        }
        setLocale("en_us");
        return loadPlannerData(patch, plannerFileUrl(patch, "en_us"), show);
      })
      .catch((e) => setError(e));
  }, []);
  return { locale, data, error };
}

/** the set's file in a Riot locale */
function plannerFileUrl(patch: string, fileLocale: string) {
  return `/${patchOrLatest(patch)}/cdragon/tft/${fileLocale}.json`;
}

/** what the units of the set cost, each once */
const costsIn = ({ u: units }: PlannerData) =>
  [...new Set(units.map(([, , cost]) => cost))].sort((a, b) => a - b);

/** PlannerBody's props */
interface PlannerBodyProps {
  patch: string;
  data: PlannerData | null;
  error: unknown;
  cost: number;
  toast: (message: string) => void;
  /** the Riot locale of the file read */
  locale: string;
}

/** the planner once its data is in, else the error loading it, else a loading line */
function PlannerBody({ patch, data, error, cost, toast, locale }: PlannerBodyProps) {
  if (data) {
    return (
      <TeamPlan
        patch={patch}
        data={data}
        cost={cost}
        toast={toast}
        lang={langAttributeOf(locale)}
      />
    );
  }
  if (error) {
    return <ViewError error={error} />;
  }
  return <ViewLoading />;
}
