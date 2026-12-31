// A model alone in a frame on somebody else's page: what its player has for that (lib/embed-view). Both views of
// models give this, each for its own.
import { computed, type ReadonlySignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Clip } from "./character/clips";
import type { Translate } from "./dict";
import type { EmbedStatus, EmbedView } from "./embed-view";
import type { Spot } from "./viewer/camera";
import type { ModelPlayer } from "./viewer/player";

interface Alone {
  /** the view's own words */
  t: Translate;
  player: ModelPlayer;
  name: ReadonlySignal<string>;
  /** in the order of the view's list */
  clips(): Clip[];
  retry(): void;
  /** why there is no model */
  missing(): string;
}

export function embedPlayer({ t, player, name, clips, retry, missing }: Alone): EmbedView {
  /** where the camera was on the last canvas: the next one begins there */
  let left: Spot | undefined;

  const Stage: FunctionComponent = () => {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
      const gone = new AbortController();
      if (canvas.current) {
        player.attach(canvas.current, gone.signal, left);
      }
      return () => {
        left = player.spot();
        gone.abort();
      };
    }, []);
    return (
      <canvas
        ref={canvas}
        class="embed-stage__canvas"
        tabIndex={0}
        aria-label={t("canvas", { name: name.value })}
      >
        {t("noWebgl")}
      </canvas>
    );
  };

  function step(places: 1 | -1) {
    const all = clips();
    const now = player.waiting.peek() ?? player.clip.peek();
    const place = all.findIndex((clip) => clip.name === now?.name);
    const next = all[(place + places + all.length) % all.length];
    if (next) {
      player.play(next);
    }
  }

  return {
    name,
    status: computed(() => statusOf(t, player, missing)),
    Stage,
    retry,
    turnBy: player.turnBy,
    oneFinger: "turn",
    clips: {
      label: computed(() => (player.waiting.value ?? player.clip.value)?.label),
      count: computed(() => clips().length),
      isPlaying: player.playing,
      togglePlay: player.togglePlay,
      step,
    },
  };
}

function statusOf(t: Translate, player: ModelPlayer, missing: () => string): EmbedStatus {
  const { value: now } = player.status;
  if (!player.canDraw.value) {
    return { kind: "noWebgl", text: "" };
  }
  if (now === "missing") {
    return { kind: "trouble", text: missing(), canRetry: false };
  }
  if (now === "failed") {
    return { kind: "trouble", text: t(now), canRetry: true };
  }
  const { value: progress } = player.progress;
  return now === "ready"
    ? { kind: now, text: "" }
    : { kind: now, text: t("loading", { percent: Math.round(progress * 100) }), progress };
}
