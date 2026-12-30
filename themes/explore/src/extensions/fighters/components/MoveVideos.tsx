// All videos of a fighter: a player, and beside it the buttons of each, with the move's name where it is
// known.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { VideoScreen } from "../../../components/VideoScreen";
import type { Translate } from "../../../lib/dict";
import { partOf } from "../../../lib/list-address";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { FightersState } from "../state/fighters";
import type { Fighter, MoveVideo } from "../state/files";
import { langOf } from "../state/library";
import { videosInOrder } from "../state/moves";
import { Keys } from "./Keys";

/** MoveVideos' props */
export interface MoveVideosProps {
  t: Translate;
  state: FightersState;
  fighter: Fighter;
}

/** the first one with a name stands ready until one is picked */
export const MoveVideos: FunctionComponent<MoveVideosProps> = ({ t, state, fighter }) => {
  const list = useRef<HTMLDivElement>(null);
  const videos = videosInOrder(fighter);
  const picked = videos.find(({ label }) => partOf("video", label) === state.part.value);
  const shown = picked ?? videos.find(({ move }) => move) ?? videos[0];
  // the address can have one that is far down the list
  useLayoutEffect(() => {
    const row = list.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (list.current && row) {
      list.current.scrollTop = row.offsetTop - list.current.clientHeight / 2;
    }
  }, []);
  if (!shown) {
    return null;
  }

  const part = partOf("video", shown.label);
  const { wide, large } = fighter.portraits;
  return (
    <section class="numbers-group">
      <h3>
        {t("videos")}
        <span class="num">{videos.length}</span>
      </h3>
      <div class="move-videos">
        <div class="move-player">
          <VideoScreen
            source={fileUrl(state.version, shown.video)}
            poster={pictureOf(state.version, wide ?? large, 512)}
            label={t("play", { name: fighter.name })}
            isPlaying={state.playing.value === part}
            onStart={() => state.play(part)}
            isLoop
          />
          <p class="move-player__caption">
            <VideoName t={t} state={state} fighter={fighter} video={shown} />
          </p>
        </div>

        <div class="move-videos__list" ref={list}>
          {videos.map((video) => (
            <button
              key={video.label}
              type="button"
              class="move-cell"
              aria-pressed={video === picked}
              onClick={() => state.play(partOf("video", video.label))}
            >
              <VideoName t={t} state={state} fighter={fighter} video={video} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  MoveVideos.displayName = "MoveVideos";
}

/** the buttons and the move, or what the makers call the video */
function VideoName({ t, state, fighter, video }: MoveVideosProps & { video: MoveVideo }) {
  const { input, notation, label } = video;
  const name = fighter.moves.find(({ id }) => id === video.move)?.name;
  return (
    <>
      {input && <Keys t={t} input={input} notation={notation} />}
      <span class="move-name" lang={name && langOf(state, name)}>
        {name ?? (input ? "" : label)}
      </span>
    </>
  );
}
