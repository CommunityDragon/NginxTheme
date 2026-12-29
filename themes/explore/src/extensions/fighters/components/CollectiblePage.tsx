// A taunt, a sticker, a stage and everything else that is only looked at: as large as the game has it.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { VideoScreen } from "../../../components/VideoScreen";
import type { Translate } from "../../../lib/dict";
import { clearPicture, fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { FightersState } from "../state/fighters";
import type { Finisher, Listed } from "../state/files";
import { fighterOf, langOf } from "../state/library";
import { ownedBy, ownerOf } from "../state/lists";
import { MovingSticker } from "./MovingSticker";
import { PageHeader } from "./PageHeader";
import { ThingTiles } from "./ThingTiles";
import { TwoPartCard } from "./TwoPartCard";
import { iconPathOf, LOOKS } from "./things";

/** CollectiblePage's props */
export interface CollectiblePageProps {
  t: Translate;
  state: FightersState;
  listed: Listed;
}

/** what the game says about it, when it does, and more of the same fighter */
export const CollectiblePage: FunctionComponent<CollectiblePageProps> = (props) => {
  const { t, state, listed } = props;
  const { kind, thing } = listed;
  const description = "description" in thing ? thing.description : "";
  const owner = fighterOf(state, ownerOf(thing));
  const others = ownedBy(state, kind, owner?.id ?? null);

  return (
    <>
      <PageHeader t={t} state={state} />
      {kind === "titles" ? (
        description && (
          <p class="numbers-card about-text" lang={langOf(state, description)}>
            {description}
          </p>
        )
      ) : (
        <Art {...props}>
          {description && (
            <p class="about-text" lang={langOf(state, description)}>
              {description}
            </p>
          )}
        </Art>
      )}
      {owner && (
        <ThingTiles
          t={t}
          state={state}
          title={`${t(kind)}: ${owner.name}`}
          kind={kind}
          things={others.filter((other) => other.thing.id !== thing.id)}
        />
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  CollectiblePage.displayName = "CollectiblePage";
}

/** the picture in the form it has in the game */
const Art: FunctionComponent<CollectiblePageProps> = ({ t, state, listed, children }) => {
  const { kind, thing } = listed;
  const { version } = state;
  const common = { label: t("fullPicture"), children };
  switch (kind) {
    case "cards":
      return (
        <ArtPage
          {...common}
          shape="is-banner"
          picture={clearPicture(version, thing.picture, 320)}
          media={thing.foreground && <TwoPartCard version={version} card={thing} />}
        />
      );
    case "stages":
      return (
        <ArtPage
          {...common}
          shape="is-video"
          picture={clearPicture(version, thing.picture, 1024)}
        />
      );
    case "finishers":
      return (
        <ArtPage
          {...common}
          shape="is-video"
          picture={clearPicture(version, thing.picture)}
          media={thing.video && <FinisherVideo t={t} state={state} finisher={thing} />}
        />
      );
    default:
      return (
        <ArtPage
          {...common}
          shape="is-square"
          look={LOOKS[kind]}
          picture={clearPicture(version, iconPathOf(listed))}
          media={
            kind === "stickers" &&
            thing.sheet && <MovingSticker version={version} sticker={thing} sheet={thing.sheet} />
          }
        />
      );
  }
};

/** what is started on a finisher's page, of which there is only one */
const FINISHER = "finisher";

function FinisherVideo(props: { t: Translate; state: FightersState; finisher: Finisher }) {
  const { t, state, finisher } = props;
  return (
    <VideoScreen
      source={fileUrl(state.version, finisher.video ?? "")}
      poster={pictureOf(state.version, finisher.picture, 512)}
      label={t("play", { name: finisher.name })}
      isPlaying={state.playing.value === FINISHER}
      onStart={() => {
        state.playing.value = FINISHER;
      }}
    />
  );
}
