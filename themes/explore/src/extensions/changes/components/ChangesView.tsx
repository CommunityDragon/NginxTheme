// The view: what a patch changed, its texts, its files and the champions beside each other, and what patches did
// to one champion, item, agent … in a sheet over them.
import type { FunctionComponent } from "preact";
import { KindBar } from "../../../components/KindBar";
import { ThingSheet } from "../../../components/ThingSheet";
import { folderOf } from "../../../lib/changes-url";
import type { Translate } from "../../../lib/dict";
import { historyOf } from "../state/address";
import type { Changes } from "../state/changes";
import { isAnythingFitting } from "../state/fitting";
import { isOtherGame, titleOf } from "../state/other-games";
import { onlyPart } from "../state/parts";
import { ChampionList } from "./ChampionList";
import { FileChanges } from "./FileChanges";
import { FilterBar } from "./FilterBar";
import { GoneThings } from "./GoneThings";
import { History } from "./History";
import { MatchNumbers } from "./MatchNumbers";
import { NewThings } from "./NewThings";
import { NothingFits } from "./NothingFits";
import { Notice } from "./Notice";
import { NumberChanges } from "./NumberChanges";
import { ComparedWith, PatchChoice } from "./PatchChoice";
import { TextChanges } from "./TextChanges";

/** ChangesView's props */
export interface ChangesViewProps {
  t: Translate;
  changes: Changes;
}

/** everything in the sheet; the lists slide from one to the next */
export const ChangesView: FunctionComponent<ChangesViewProps> = ({ t, changes }) => {
  const tab = changes.tab.value;
  const tabs = changes.tabs.value;
  const { champion, thing } = changes.picks.value;
  const [kind] = champion ? ["champions"] : thing.split("/");

  return (
    <>
      <KindBar
        kinds={tabs.map((id) => ({ id, title: t(id) }))}
        shown={tab}
        onShow={(id) => changes.showTab(tabs.find((one) => one === id) ?? tab)}
      >
        <PatchChoice t={t} changes={changes} />
      </KindBar>
      <div key={tab} class="view-page">
        <FilterBar t={t} changes={changes} />
        {tab !== "champions" && <ComparedWith t={t} changes={changes} />}
        <List t={t} changes={changes} />
      </div>
      <ThingSheet
        page={historyOf(changes.picks.value)}
        onClose={changes.close}
        steps={changes.steps.value}
        name={titleOf(t, "changed", changes.game, kind)}
      >
        <History t={t} changes={changes} />
      </ThingSheet>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ChangesView.displayName = "ChangesView";
}

function List({ t, changes }: ChangesViewProps) {
  const patch = changes.patch.value;
  switch (changes.tab.value) {
    case "texts":
      return <TextChanges t={t} changes={changes} />;
    case "champions":
      return <ChampionList t={t} changes={changes} />;
    case "files":
      return patch ? (
        <FileChanges t={t} changes={changes} patch={patch} />
      ) : (
        <Notice t={t} changes={changes} />
      );
    default:
      return <Overview t={t} changes={changes} />;
  }
}

/** new champions and skins, the numbers, the smaller new things, what is gone */
function Overview({ t, changes }: ChangesViewProps) {
  const { game } = changes;
  const word = changes.text.value;
  const part = changes.part.value;
  const whole = changes.patch.value;
  const patch = whole && onlyPart(whole, part);
  const isEmpty = patch && isOtherGame(game) && !isAnythingFitting(patch, word);
  const folder = folderOf(game, patch?.patch ?? "");

  return (
    <>
      {game === "val" && <MatchNumbers t={t} changes={changes} />}
      {isEmpty && word.trim() !== "" && <NothingFits t={t} changes={changes} />}
      {isEmpty && word.trim() === "" && <p class="changes-none">{t("nothingChanged")}</p>}
      {patch ? (
        <>
          <NewThings t={t} game={game} folder={folder} patch={patch} word={word} isFirst />
          {(part === "" || patch.numbers.length > 0) && (
            <NumberChanges t={t} changes={changes} folder={folder} patch={patch} word={word} />
          )}
          <NewThings t={t} game={game} folder={folder} patch={patch} word={word} />
          <GoneThings t={t} game={game} patch={patch} word={word} />
        </>
      ) : (
        <Notice t={t} changes={changes} />
      )}
    </>
  );
}
