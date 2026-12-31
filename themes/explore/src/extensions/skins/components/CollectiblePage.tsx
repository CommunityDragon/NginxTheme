// An icon, an emote, a ward and everything else that is only looked at: its picture, what the client says
// about it, and more of the same set.
import type { ComponentChildren, FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { TileShelf } from "../../../components/TileShelf";
import { VideoScreen } from "../../../components/VideoScreen";
import type { Translate } from "../../../lib/dict";
import type { ListTargetOf } from "../../../lib/list-state";
import { clearPicture, fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { Finisher, Listed } from "../state/files";
import { langOf } from "../state/library";
import { emotesOf, thingsOfSet } from "../state/lists";
import type { SkinsState } from "../state/skins";
import { PageHeader } from "./PageHeader";
import { PatchLink } from "./PatchLink";
import { LOOKS, layoutOf } from "./things";

/** CollectiblePage's props */
export interface CollectiblePageProps {
  t: Translate;
  state: SkinsState;
  /** all but skins and lines, which have pages of their own */
  listed: Listed;
}

/** where a set or a champion has many */
const MOST_ROWS = 3;

/** as small as in the game, but for the nexus finishers, which are videos */
export const CollectiblePage: FunctionComponent<CollectiblePageProps> = (props) => {
  const { t, state, listed } = props;
  const { kind, thing } = listed;
  const text = "description" in thing ? thing.description : "";
  const about = text && (
    <p class="about-text" lang={langOf(state, text)}>
      {text}
    </p>
  );

  return (
    <>
      <PageHeader t={t} state={state}>
        {t(`one_${kind}`)}
        {factsOf(listed).map((fact) => ` · ${fact}`)}
        {" · "}
        <PatchLink t={t} state={state} of={listed} />
      </PageHeader>
      {listed.kind === "finishers" ? (
        <FinisherArt t={t} state={state} finisher={listed.thing}>
          {about}
        </FinisherArt>
      ) : (
        <ArtPage
          shape={`is-square is-small is-${kind}`}
          look={LOOKS[kind]}
          picture={clearPicture(state.version, "picture" in thing ? thing.picture : null)}
          label={t("fullPicture")}
        >
          {about}
        </ArtPage>
      )}
      <MoreOfIt {...props} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  CollectiblePage.displayName = "CollectiblePage";
}

/** what the files know besides the text: the year and the team of an icon */
function factsOf({ kind, thing }: Listed) {
  if (kind !== "icons") {
    return [];
  }
  const { year, esports } = thing;
  return [esports?.team, esports?.event, year].filter(Boolean);
}

interface FinisherArtProps {
  t: Translate;
  state: SkinsState;
  finisher: Finisher;
  children?: ComponentChildren;
}

function FinisherArt({ t, state, finisher, children }: FinisherArtProps) {
  const { version, playing } = state;
  const { name, picture, video } = finisher;
  return (
    <ArtPage
      shape="is-video"
      picture={clearPicture(version, picture, 1024)}
      media={
        video && (
          <VideoScreen
            source={fileUrl(version, video)}
            poster={pictureOf(version, picture, 1024)}
            label={t("play", { name })}
            isPlaying={playing.value === video}
            onStart={() => {
              playing.value = video;
            }}
          />
        )
      }
      label={t("fullPicture")}
    >
      {children}
    </ArtPage>
  );
}

interface More {
  name: string;
  /** a list with all of them, where there is a filter for it */
  to?: ListTargetOf<Listed>;
  things: Listed[];
}

/** the sets of an icon or a ward, and the champions of an emote */
function moreOf(state: SkinsState, { kind, thing }: Listed): More[] {
  switch (kind) {
    case "icons":
    case "wards":
      return thing.sets.map((set) => ({ name: set, things: thingsOfSet(state, kind, set) }));
    case "emotes":
      return thing.champions.map(({ id, name }) => ({
        name,
        to: { kind, key: "", filters: { of: [id] } },
        things: emotesOf(state, id),
      }));
    default:
      return [];
  }
}

function MoreOfIt({ t, state, listed }: CollectiblePageProps) {
  const layout = layoutOf(t, state, listed.kind);
  return (
    <>
      {moreOf(state, listed).map(({ name, to, things }) => (
        <TileShelf
          key={name}
          state={state}
          title={name}
          lang={langOf(state, name)}
          to={to}
          things={things.filter(({ thing }) => thing.id !== listed.thing.id)}
          layout={layout}
          mostRows={to && MOST_ROWS}
        />
      ))}
    </>
  );
}
