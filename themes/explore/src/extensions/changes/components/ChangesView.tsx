// The view's main column: what a patch changed, or what patches did to one champion.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Changes } from "../state/changes";
import { FileChanges } from "./FileChanges";
import { History } from "./History";
import { JumpBar } from "./JumpBar";
import { NewThings } from "./NewThings";
import { Notice } from "./Notice";
import { NumberChanges } from "./NumberChanges";
import { PatchHeader } from "./PatchHeader";

/** ChangesView's props */
export interface ChangesViewProps {
  t: Translate;
  changes: Changes;
}

/** everything in #center: new champions and skins, the numbers, the smaller new things, the files */
export const ChangesView: FunctionComponent<ChangesViewProps> = ({ t, changes }) => {
  if (changes.picks.value.champion) {
    return <History t={t} changes={changes} />;
  }
  const patch = changes.patch.value;
  const folder = `${changes.game}/${patch?.patch}`;
  return (
    <>
      <PatchHeader t={t} changes={changes} />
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
};

if (import.meta.env.MODE === "development") {
  ChangesView.displayName = "ChangesView";
}
