// The stage of a map one can walk through: the canvas it is drawn on, the names of its places, what takes the
// keys and the fingers when walking, and under it how to move about.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import type { Callout } from "../state/world/games";
import type { WorldViewer } from "../state/world/viewer";
import { LoadingBar } from "./LoadingBar";
import { NoMaps } from "./NoMaps";
import { PlaceNames } from "./PlaceNames";
import { StageBar } from "./StageBar";
import { StageMessage } from "./StageMessage";
import { WalkPad } from "./WalkPad";

/** WorldStage's props */
export interface WorldStageProps {
  t: Translate;
  viewer: WorldViewer;
}

/** nobody needs the names of places while walking through them */
const NO_NAMES: Callout[] = [];

/** the stage, what is over it and the bar under it */
export const WorldStage: FunctionComponent<WorldStageProps> = ({ t, viewer }) => {
  const stage = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const gone = new AbortController();
    if (canvas.current && view.current && pad.current) {
      const parts = { canvas: canvas.current, view: view.current, pad: pad.current };
      viewer.attach(parts, gone.signal);
    }
    return () => gone.abort();
  }, []);

  const { texts } = viewer.game;
  const isLoading = viewer.status.value === "loading";
  const isWalking = viewer.isWalking.value;
  const isTouched = matchMedia("(pointer: coarse)").matches;
  const [walkHint, viewHint] = isTouched
    ? ["hintWalkTouch", texts.hintTouch]
    : ["hintWalk", texts.hint];
  const percent = Math.round(viewer.progress.value * 100);
  const { picture = "" } = viewer.entry.value ?? {};
  const hasNames = viewer.hasNames.value && !isWalking && viewer.status.value === "ready";
  const callouts = hasNames ? viewer.callouts.value : NO_NAMES;
  const names = { text: "callouts", isOn: viewer.hasNames, onToggle: viewer.toggleNames };
  return (
    <div class="map-view__main">
      <div class="map-stage dark" ref={stage} aria-busy={isLoading}>
        <div class="map-stage__view" ref={view}>
          <canvas
            ref={canvas}
            class="map-stage__canvas"
            tabIndex={0}
            aria-label={t("canvasWorld", { name: viewer.name.value })}
          >
            {t("noWebgl")}
          </canvas>
          <PlaceNames
            places={callouts}
            lang="en"
            map={viewer.id.value}
            labels={viewer.labels}
            redraw={viewer.placeNames}
            onPick={(index) => viewer.walkTo(callouts[index])}
          />
        </div>
        <WalkPad t={t} viewer={viewer} pad={pad} />
        {viewer.status.value !== "ready" && picture && (
          <img key={picture} class="map-stage__poster" src={smallPicture(picture, 512)} alt="" />
        )}
        <Ways t={t} viewer={viewer} />
        <Message t={t} viewer={viewer} />
        <LoadingBar isLoading={isLoading} percent={percent} text={t("loading", { percent })} />
      </div>
      <StageBar
        t={t}
        hint={t(isWalking ? walkHint : viewHint)}
        switches={viewer.game.hasCallouts ? [names] : []}
        isIdle={viewer.status.value !== "ready" || !viewer.canDraw.value}
        reset={{ text: t(texts.reset), isOff: !viewer.isMoved.value, run: viewer.reset }}
        zoomBy={isWalking ? undefined : viewer.zoomBy}
        stage={stage}
      />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  WorldStage.displayName = "WorldStage";
}

/** the two ways to move: over the map, and through it */
function Ways({ t, viewer }: WorldStageProps) {
  const isWalking = viewer.isWalking.value;
  const isIdle = viewer.status.value !== "ready" || !viewer.canDraw.value;
  const ways = [
    { text: viewer.game.texts.overview, isOn: !isWalking, run: viewer.leave },
    { text: "walk", isOn: isWalking, run: () => isWalking || viewer.walkTo() },
  ];
  return (
    <div class="map-stage__versions">
      <div class="tabs" role="group" aria-label={t("ways")}>
        {ways.map(({ text, isOn, run }) => (
          <button
            key={text}
            type="button"
            class={isOn ? "on" : ""}
            aria-pressed={isOn}
            disabled={isIdle}
            onClick={run}
          >
            {t(text)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** why there is nothing to see, and what to do about it */
function Message({ t, viewer }: WorldStageProps) {
  const status = viewer.status.value;
  if (status === "none") {
    return <NoMaps t={t} game={viewer.version.split("/")[0]} />;
  }

  if (status === "missing") {
    return <StageMessage text={t("notHere")} isAlert={true} />;
  }
  if (status === "failed") {
    return (
      <StageMessage text={t("failed")} isAlert={true}>
        <button type="button" class="chip" onClick={viewer.retry}>
          {t("retry")}
        </button>
      </StageMessage>
    );
  }

  return viewer.canDraw.value ? null : <StageMessage text={t("noWebgl")} />;
}
