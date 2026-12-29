// What a page is about: the picture, the name, which opens the list of all, whose it is and how rare, and
// its file.
import type { ComponentChildren, FunctionComponent } from "preact";
import { ThingHeader } from "../../../components/ThingHeader";
import type { Translate } from "../../../lib/dict";
import { fileOf } from "../../../lib/file-library";
import { pictureOf } from "../../../lib/version-pictures";
import type { FightersState } from "../state/fighters";
import type { Listed } from "../state/files";
import { fighterOf, langOf } from "../state/library";
import { ownerOf } from "../state/lists";
import { PageLink } from "./PageLink";
import { iconPathOf, LOOKS, rarityOf } from "./things";

/** PageHeader's props */
export interface PageHeaderProps {
  t: Translate;
  state: FightersState;
  /** the line under the name, in place of whose it is and how rare */
  subtitle?: ComponentChildren;
}

/** the browser's own list gets slow with many names */
const MOST_NAMES = 400;

/** a title has no picture: its fighter stands for it */
const faceOf = (state: FightersState, listed: Listed) =>
  iconPathOf(listed) ?? fighterOf(state, ownerOf(listed.thing))?.portraits.small ?? null;

/** as high before the lists are there; the names are those of the side column */
export const PageHeader: FunctionComponent<PageHeaderProps> = ({ t, state, subtitle }) => {
  const { kind } = state.picks.value;
  if (kind === "collectibles") {
    return null;
  }
  const shown = state.shown.value;
  const found = state.found.value.filter((listed) => listed.kind === kind);
  // a filter that leaves out the thing itself would leave the list without it
  const isFound = found.some(({ thing }) => thing === shown?.thing);
  const listed = shown && !isFound ? [shown, ...found] : found;
  const isLong = state.lists[kind].value.length > MOST_NAMES;

  return (
    <ThingHeader
      icon={pictureOf(state.version, shown ? faceOf(state, shown) : null, 80)}
      look={LOOKS[kind]}
      label={t(kind)}
      name={shown?.thing.name}
      lang={shown && langOf(state, shown.thing.name)}
      picked={shown?.thing.id ?? ""}
      rows={isLong ? undefined : listed.map(({ thing }) => ({ key: thing.id, name: thing.name }))}
      onPick={(key) => state.pick({ kind, key })}
      subtitle={subtitle ?? (shown && <Facts t={t} state={state} shown={shown} />)}
    >
      <a class="chip" href={fileOf(state.version, kind, state.locale.value)} title={t("file")}>
        JSON
      </a>
    </ThingHeader>
  );
};

if (import.meta.env.MODE === "development") {
  PageHeader.displayName = "PageHeader";
}

/** the fighter it belongs to, and the few words that the files have about it */
function Facts({ t, state, shown }: { t: Translate; state: FightersState; shown: Listed }) {
  const { kind, thing } = shown;
  const owner = fighterOf(state, ownerOf(thing));
  const facts = [
    kind === "skins" && thing.isBase && t("base"),
    "rarity" in thing && rarityOf(t, thing.rarity),
    kind === "avatar" && t(`part_${thing.part}`),
    kind === "emotes" && thing.isGroup && t("forTwo"),
    kind === "fuses" && !thing.isPlayable && t("notPlayable"),
  ].filter(Boolean);
  return (
    <>
      {owner && (
        <PageLink state={state} to={{ kind: "fighters", key: owner.id }} class="owner-link">
          {owner.name}
        </PageLink>
      )}
      {owner && facts.length > 0 && " · "}
      {facts.join(" · ")}
    </>
  );
}
