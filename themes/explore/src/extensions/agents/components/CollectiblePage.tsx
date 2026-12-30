// A card, a spray, a map, a rank and everything else that is only looked at: its pictures as the game has
// them, and what the game says about it.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import type { Translate } from "../../../lib/dict";
import { clearPicture } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import type { Listed } from "../state/files";
import { langOf } from "../state/library";
import { kindName } from "../state/names";
import { FromPass } from "./FromPass";
import { OwnerLink } from "./OwnerLink";
import { PageHeader } from "./PageHeader";
import { PictureSet, type SetPicture } from "./PictureSet";
import { iconOf } from "./things";

/** CollectiblePage's props */
export interface CollectiblePageProps {
  t: Translate;
  state: AgentsState;
  listed: Listed;
  /** what belongs below the picture is still on its way */
  isOutlined?: boolean;
}

/** the kinds of which there can be several pictures */
function setOf({ kind, thing }: Listed): { look: string; pictures: SetPicture[] } | undefined {
  switch (kind) {
    case "cards":
      return {
        look: "is-card",
        pictures: [
          { path: thing.large, side: 512, look: "is-tall" },
          { path: thing.wide, side: 512, look: "is-long" },
          { path: thing.small, side: 512, look: "is-small" },
        ],
      };
    case "maps":
      return {
        look: "is-map",
        pictures: [
          { path: thing.picture, side: 1024, look: "is-screen" },
          { path: thing.minimap, side: 1024, look: "is-minimap" },
        ],
      };
    case "ranks":
      return {
        look: "is-rank",
        pictures: [
          { path: thing.picture, side: 320, look: "is-large" },
          { path: thing.up, side: 320, look: "is-up" },
          { path: thing.down, side: 320, look: "is-down" },
        ],
      };
    default:
      return undefined;
  }
}

/** a version without pictures says so where there is nothing else to tell */
export const CollectiblePage: FunctionComponent<CollectiblePageProps> = (props) => {
  const { t, state, listed, isOutlined } = props;
  const { kind, thing } = listed;
  const text = kind === "titles" ? t("titleAbout") : "description" in thing && thing.description;
  const about = text && (
    <p class="about-text" lang={kind === "titles" ? undefined : langOf(state, text)}>
      {text}
    </p>
  );

  return (
    <>
      <PageHeader t={t} state={state}>
        {kindName(t, kind)}
        <OwnerLink state={state} of={listed} isNext />
        {kind === "maps" && thing.coordinates && ` · ${thing.coordinates}`}
      </PageHeader>
      {state.hasPictures && kind !== "titles" ? (
        <Pictures {...props}>{about}</Pictures>
      ) : (
        <section class="numbers-card">{about || <NoPictures t={t} />}</section>
      )}
      {isOutlined ? (
        <div class="page-rest" aria-busy />
      ) : (
        <FromPass t={t} state={state} listed={listed} />
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  CollectiblePage.displayName = "CollectiblePage";
}

const NoPictures = ({ t }: { t: Translate }) => <p class="about-text">{t("picturesFrom")}</p>;

const Pictures: FunctionComponent<CollectiblePageProps> = ({ t, state, listed, children }) => {
  const label = t("fullPicture");
  const set = setOf(listed);
  if (set?.pictures.some(({ path }) => path)) {
    return <PictureSet version={state.version} label={label} {...set} />;
  }

  const { path, look } = iconOf(state, listed);
  if (!path && !children) {
    return <section class="numbers-card about-text">{t("noPicture")}</section>;
  }
  // the pictures of the modes are photos, all others are as small as in the game
  const isPhoto = listed.kind === "modes" && listed.thing.picture;
  return (
    <ArtPage
      shape={isPhoto ? undefined : "is-square is-small"}
      look={look}
      picture={clearPicture(state.version, path, isPhoto ? 1024 : 512)}
      label={label}
    >
      {children}
    </ArtPage>
  );
};
