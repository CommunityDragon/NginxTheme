// The page's main column: what can be asked, then what is asked now and its answer.
import type { Signal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Finder } from "../state/finder";
import { FindBar } from "./FindBar";
import { GivenPage } from "./GivenPage";
import { LikePage } from "./LikePage";
import { StartPage } from "./StartPage";
import { WordsPage } from "./WordsPage";

/** the props of the page's parts */
export interface FindProps {
  /** the extension's strings */
  t: Translate;
  finder: Finder;
}

/** FindView's props */
export interface FindViewProps extends FindProps {
  /** a file is dragged over the page */
  isDragged: Signal<boolean>;
}

/** what is under the field slides from page to page */
export const FindView: FunctionComponent<FindViewProps> = ({ t, finder, isDragged }) => {
  const question = finder.question.value;
  const about = "like" in question ? question.like : "id" in question && question.id;
  return (
    <>
      <FindBar t={t} finder={finder} />
      <div key={`${question.kind}/${about}`} class="view-page">
        <Page t={t} finder={finder} />
      </div>
      {isDragged.value && <p class="find-over glass">{t("letGo")}</p>}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  FindView.displayName = "FindView";
}

function Page({ t, finder }: FindProps) {
  const question = finder.question.value;
  if (question.kind === "words") {
    return <WordsPage t={t} finder={finder} words={question.words} />;
  }
  if (question.kind === "like") {
    return <LikePage t={t} finder={finder} like={question.like} />;
  }

  const picture = finder.picture.value;
  if (picture && picture.canvas !== "unreadable") {
    return <GivenPage t={t} finder={finder} canvas={picture.canvas} />;
  }
  if (question.kind === "given") {
    return <StartPage t={t} finder={finder} note={t(picture ? "unreadable" : "lost")} />;
  }
  return <StartPage t={t} finder={finder} />;
}
