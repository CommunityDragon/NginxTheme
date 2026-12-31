// The view's main column: what a patch changed, or what patches did to one champion, item, agent …
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { folderOf } from "../../../lib/changes-url";
import type { Translate } from "../../../lib/dict";
import { historyOf } from "../state/address";
import type { Changes } from "../state/changes";
import { isAnythingFitting } from "../state/fitting";
import { isOtherGame } from "../state/other-games";
import { FileChanges } from "./FileChanges";
import { GoneThings } from "./GoneThings";
import { History } from "./History";
import { JumpBar } from "./JumpBar";
import { MatchNumbers } from "./MatchNumbers";
import { NewThings } from "./NewThings";
import { NothingFits } from "./NothingFits";
import { Notice } from "./Notice";
import { NumberChanges } from "./NumberChanges";
import { PatchHeader } from "./PatchHeader";
import { TextChanges } from "./TextChanges";

/** ChangesView's props */
export interface ChangesViewProps {
  t: Translate;
  changes: Changes;
}

/** everything in #center: a patch with its texts beside all the rest, or the history of a thing */
export const ChangesView: FunctionComponent<ChangesViewProps> = ({ t, changes }) => {
  if (historyOf(changes.picks.value)) {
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

/** new champions and skins, the numbers, the smaller new things, what is gone, the files */
function Overview({ t, changes }: ChangesViewProps) {
  const { game } = changes;
  const patch = changes.patch.value;
  const word = changes.filter.value;
  const isEmpty = patch && isOtherGame(game) && !isAnythingFitting(patch, word);
  const folder = folderOf(game, patch?.patch ?? "");

  return (
    <>
      {game === "val" && <MatchNumbers t={t} changes={changes} />}
      <JumpBar t={t} game={game} patch={patch} />
      {isEmpty && word.trim() !== "" && <NothingFits t={t} changes={changes} patch={patch} />}
      {isEmpty && word.trim() === "" && <p class="changes-none">{t("nothingChanged")}</p>}
      {patch ? (
        <>
          <NewThings t={t} game={game} folder={folder} patch={patch} word={word} isFirst />
          <NumberChanges t={t} changes={changes} folder={folder} patch={patch} word={word} />
          <NewThings t={t} game={game} folder={folder} patch={patch} word={word} />
          <GoneThings t={t} game={game} patch={patch} word={word} />
          <FileChanges t={t} changes={changes} patch={patch} />
        </>
      ) : (
        <Notice t={t} changes={changes} />
      )}
    </>
  );
}
