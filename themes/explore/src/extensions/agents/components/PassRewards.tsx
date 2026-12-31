// What a pass gives, chapter by chapter: every reward leads to its page here, but for the currencies.
import type { FunctionComponent } from "preact";
import { ArtTiles, type LinkedArt } from "../../../components/ArtTiles";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { ListedPass } from "../state/files";
import { langOf } from "../state/library";
import { hasPage, kindName } from "../state/names";
import { isFree, type PassPart, type PassReward, partsOf } from "../state/passes";
import { lookOf, SMALL } from "./things";

/** PassRewards' props */
export interface PassRewardsProps {
  t: Translate;
  state: AgentsState;
  pass: ListedPass;
}

/** in a pass that is free as a whole, no reward has to say it */
export const PassRewards: FunctionComponent<PassRewardsProps> = ({ t, state, pass }) => {
  const isSaid = !isFree(pass);
  return (
    <>
      {partsOf(pass).map((part, index) => (
        <ArtTiles
          key={index}
          title={titleOf(t, part)}
          tiles={part.rewards.map((one, place) => tileOf(t, state, one, { place, isSaid }))}
          shape={SMALL}
          isUncounted={part.chapter !== undefined}
        />
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  PassRewards.displayName = "PassRewards";
}

function titleOf(t: Translate, { chapter, isEpilogue }: PassPart) {
  if (isEpilogue) {
    return t("epilogue");
  }
  return chapter === undefined ? t("rewards") : t("chapter", { n: chapter });
}

/** where a reward stands in its chapter, and whether a free one says that it is */
interface Place {
  place: number;
  isSaid: boolean;
}

function tileOf(
  t: Translate,
  state: AgentsState,
  { reward, xp }: PassReward,
  { place, isSaid }: Place,
): LinkedArt {
  const { kind, id, name, picture, amount } = reward;
  const isPage = id !== null && kind !== "currencies" && hasPage(kind);
  return {
    key: `${place}/${id}`,
    link: isPage ? state.linkTo({ kind, key: id }) : undefined,
    thing: {
      name,
      lang: langOf(state, name),
      source: pictureOf(state.version, picture, 320),
      look: picture ? lookOf(kind) : undefined,
      // titles have none
      word: picture ? undefined : kindName(t, kind),
      count: amount !== null && amount > 1 ? amount : undefined,
      about: isSaid && reward.isFree ? <b class="free-word">{t("free")}</b> : xpText(t, xp),
    },
  };
}

/** the first level is there from the start */
const xpText = (t: Translate, xp = 0) =>
  xp > 0 ? t("xp", { n: xp.toLocaleString(window.CD.lang) }) : undefined;
