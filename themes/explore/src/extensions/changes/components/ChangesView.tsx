// The view's main column: what a patch changed, or what patches did to one champion.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import type { Translate } from "../../../lib/dict";
import type { Changes } from "../state/changes";
import { FileChanges } from "./FileChanges";
import { History } from "./History";
import { JumpBar } from "./JumpBar";
import { NewThings } from "./NewThings";
import { Notice } from "./Notice";
import { NumberChanges } from "./NumberChanges";
import { PatchHeader } from "./PatchHeader";
import { TextChanges } from "./TextChanges";

/** ChangesView's props */
export interface ChangesViewProps {
  t: Translate;
  changes: Changes;
}

/** everything in #center: a patch with its texts beside all the rest, or a champion */
export const ChangesView: FunctionComponent<ChangesViewProps> = ({ t, changes }) => {
  if (changes.picks.value.champion) {
    return <History t={t} changes={changes} />;
  }
  const isTexts = changes.texts.isShown.value;
  return (
    <>
      <PatchHeader t={t} changes={changes} />
      {changes.hasTexts.value && (
        <KindBar
          kinds={[
            { id: "overview", title: t("overview") },
            { id: "texts", title: t("texts") },
          ]}
          shown={isTexts ? "texts" : "overview"}
          onShow={(id) => changes.showTexts(id === "texts")}
        />
      )}
      <div key={isTexts ? "texts" : "overview"} class="view-page">
        {isTexts ? <TextChanges t={t} changes={changes} /> : <Overview t={t} changes={changes} />}
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ChangesView.displayName = "ChangesView";
}

/** new champions and skins, the numbers, the smaller new things, the files */
function Overview({ t, changes }: ChangesViewProps) {
  const patch = changes.patch.value;
  const folder = `${changes.game}/${patch?.patch}`;
  return (
    <>
      <JumpBar t={t} patch={patch} />
      {patch ? (
        <>
          <NewThings t={t} folder={folder} patch={patch} word={changes.filter.value} isFirst />
          <NumberChanges t={t} folder={folder} patch={patch} word={changes.filter.value} />
          <NewThings t={t} folder={folder} patch={patch} word={changes.filter.value} />
          <FileChanges t={t} changes={changes} patch={patch} />
        </>
      ) : (
        <Notice t={t} changes={changes} />
      )}
    </>
  );
}
