// A fighter: how they fight, all their videos and moves with their frame data, what players can have of them, and who
// they are.
import type { FunctionComponent } from "preact";
import { useEffect } from "preact/hooks";
import { ArtPage } from "../../../components/ArtPage";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import { clearPicture } from "../../../lib/version-pictures";
import type { FightersState } from "../state/fighters";
import type { Fighter } from "../state/files";
import { hasFrames } from "../state/frames";
import { langOf } from "../state/library";
import { ownedBy } from "../state/lists";
import { FrameTable } from "./FrameTable";
import { MoveList } from "./MoveList";
import { MoveVideos } from "./MoveVideos";
import { PageHeader } from "./PageHeader";
import { ThingTiles } from "./ThingTiles";

/** FighterPage's props */
export interface FighterPageProps {
  t: Translate;
  state: FightersState;
  fighter: Fighter;
}

/** the kinds of things of which a fighter has the most */
const OWN = ["skins", "taunts", "stickers", "cards"] as const;

/** the story can be long: it is at the end, so that the moves are near the top */
export const FighterPage: FunctionComponent<FighterPageProps> = ({ t, state, fighter }) => {
  const { id, nickname, bio, portraits } = fighter;
  const isTold = hasFrames(fighter);
  const attacks = isTold ? state.attacks.value.get(id) : [];
  useEffect(() => {
    if (isTold) {
      state.wantFrames(id);
    }
  }, [isTold, id]);

  return (
    <>
      <PageHeader
        t={t}
        state={state}
        subtitle={<span lang={langOf(state, nickname)}>{nickname}</span>}
      />
      <ArtPage
        picture={clearPicture(state.version, portraits.large, 1024)}
        look="is-portrait"
        label={t("fullPicture")}
      >
        <p class="about-text" lang={langOf(state, bio)}>
          {bio}
        </p>
      </ArtPage>

      <MoveVideos key={id} t={t} state={state} fighter={fighter} />
      <MoveList t={t} state={state} fighter={fighter} />
      {attacks ? (
        <>
          <FrameTable t={t} fighter={fighter} attacks={attacks} />
          <Rest t={t} state={state} fighter={fighter} />
        </>
      ) : (
        <div class="page-rest" aria-busy />
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  FighterPage.displayName = "FighterPage";
}

/** what is below the frame data, of which nobody knows how long it is before it is there */
function Rest({ t, state, fighter }: FighterPageProps) {
  const { id, name, story } = fighter;
  return (
    <>
      <Augments t={t} state={state} fighter={fighter} />

      {OWN.map((kind) => (
        <ThingTiles
          key={kind}
          t={t}
          state={state}
          title={t(kind)}
          kind={kind}
          things={ownedBy(state, kind, id)}
        />
      ))}
      <PageLink
        state={state}
        to={{ kind: "collectibles", key: "", filters: { of: [id] } }}
        class="btn"
      >
        {t("everythingOf", { name })}
      </PageLink>

      {story && (
        <section class="numbers-group">
          <h3>{t("story")}</h3>
          <div class="numbers-card">
            <p class="about-text" lang={langOf(state, story)}>
              {story}
            </p>
          </div>
        </section>
      )}
    </>
  );
}

/** what older versions do not have */
function Augments({ t, state, fighter: { augments } }: FighterPageProps) {
  if (augments.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>
        {t("augments")}
        <span class="num">{augments.length}</span>
      </h3>
      <div class="move-cards">
        {augments.map(({ id, name, description }) => (
          <article key={id} class="numbers-card move-card">
            <header>
              <h4 lang={langOf(state, name)}>{name}</h4>
            </header>
            <p class="about-text" lang={langOf(state, description)}>
              {description}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
