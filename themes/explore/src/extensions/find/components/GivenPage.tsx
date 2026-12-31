// A picture that somebody gave, the file that it is, and those that look like it.
import type { FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { InnerLink } from "../../../components/InnerLink";
import type { Question } from "../state/address";
import { nameOf, placesOf } from "../state/pictures";
import type { FindProps } from "./FindView";
import { LookAlikes } from "./LookAlikes";
import { OurPictureCard } from "./OurPictureCard";
import { PictureStage } from "./PictureStage";
import { Trouble } from "./Trouble";

/** GivenPage's props */
export interface GivenPageProps extends FindProps {
  /** none while it is read */
  canvas?: HTMLCanvasElement;
}

/** the picture and the best answer stand beside each other, as high with any answer */
export const GivenPage: FunctionComponent<GivenPageProps> = ({ t, finder, canvas }) => {
  const status = finder.status.value;
  const isAnswered = status === "waiting" || status === "done";
  return (
    <>
      <div class="find-given">
        <PictureStage t={t} finder={finder} canvas={canvas} />
        <div class={status === "waiting" ? "find-best is-waiting" : "find-best"}>
          {isAnswered ? <Best t={t} finder={finder} /> : <Trouble t={t} finder={finder} />}
        </div>
      </div>
      {isAnswered && (finder.alike.value.length > 0 || status === "waiting") && (
        <LookAlikes t={t} finder={finder} title={t("alike")} />
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  GivenPage.displayName = "GivenPage";
}

function Best({ t, finder }: FindProps) {
  const same = finder.same.value;
  if (same) {
    const question: Question = { kind: "like", like: nameOf(same) };
    return (
      <OurPictureCard t={t} picture={same} others={placesOf(same).slice(1)} label={t("isIt")}>
        <InnerLink class="btn" href={finder.linkTo(question)} onPick={() => finder.open(question)}>
          {siteText("pictures.similar")}
        </InnerLink>
      </OurPictureCard>
    );
  }

  const isDone = finder.status.value === "done";
  const hasAlike = finder.alike.value.length > 0;
  if (!isDone && !hasAlike) {
    return <div class="numbers-card numbers-card--empty" aria-busy="true" />;
  }
  return (
    <section class="numbers-card find-card is-none">
      <h3 role="status">{t(hasAlike ? "notIt" : "none")}</h3>
      <p>{t("frameHint")}</p>
    </section>
  );
}
