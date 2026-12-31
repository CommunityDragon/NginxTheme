// The given picture with the frame on it: a mouse or a finger draws the frame, moves it and pulls at its corners; the
// arrow keys move it, and with Shift they make it larger or smaller.
import type { FunctionComponent } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { type Corner, type Frame, isWhole, placeOn, type Size, WHOLE } from "../state/frame";
import { type Drag, frameAfterKey, type Scene, startDrag } from "../state/gestures";
import { ChoosePicture } from "./ChoosePicture";
import type { FindProps } from "./FindView";

/** PictureStage's props */
export interface PictureStageProps extends FindProps {
  /** none while it is read */
  canvas?: HTMLCanvasElement;
}

const CORNERS: Corner[] = ["nw", "ne", "sw", "se"];
/** how long the frame rests before its place is read out */
const SAID_AFTER_MS = 700;

/** it has its size from the start */
export const PictureStage: FunctionComponent<PictureStageProps> = ({ t, finder, canvas }) => {
  const frame = finder.frame.value;
  // the frame that is looked at closely; the picture stands still while the frame is moved
  const [close, setClose] = useState<Frame>();
  const isFramed = canvas !== undefined && !isWhole(frame);
  return (
    <div class="find-stage">
      <Stage
        t={t}
        canvas={canvas}
        frame={frame}
        close={isFramed ? close : undefined}
        onFrame={finder.setFrame}
      />
      <div class="find-stage__ways">
        <button
          type="button"
          class="btn"
          disabled={!isFramed}
          onClick={() => {
            setClose(undefined);
            finder.setFrame(WHOLE);
          }}
        >
          {t("whole")}
        </button>
        <button
          type="button"
          class="btn"
          disabled={!isFramed}
          aria-pressed={isFramed && close !== undefined}
          onClick={() => setClose(close ? undefined : frame)}
        >
          {t("zoomIn")}
        </button>
        <ChoosePicture class="btn" onPicture={finder.give}>
          {t("another")}
        </ChoosePicture>
      </div>
      <p class="hint">{t("private")}</p>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PictureStage.displayName = "PictureStage";
}

/** Stage's props */
interface StageProps extends Pick<FindProps, "t"> {
  canvas?: HTMLCanvasElement;
  frame: Frame;
  close?: Frame;
  onFrame: (frame: Frame) => void;
}

function Stage({ t, canvas, frame, close, onFrame }: StageProps) {
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag>();
  const size = useSize(stage);
  const scene: Scene | undefined = canvas &&
    size && { place: placeOn(size, canvas, close), picture: canvas, frame };

  const pointAt = ({ clientX, clientY }: PointerEvent) => {
    const box = stage.current?.getBoundingClientRect();
    return { x: clientX - (box?.left ?? 0), y: clientY - (box?.top ?? 0) };
  };
  const onPointerDown = (e: PointerEvent) => {
    if (!scene || e.button !== 0 || !e.isPrimary) {
      return;
    }
    const { corner } = (e.target as HTMLElement).dataset;
    drag.current = startDrag(scene, pointAt(e), corner as Corner | undefined);
    stage.current?.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    const next = e.isPrimary ? drag.current?.(pointAt(e)) : undefined;
    if (next) {
      onFrame(next);
    }
  };
  const letGo = () => {
    drag.current = undefined;
  };

  return (
    <div
      ref={stage}
      class="find-stage__view"
      role="application"
      aria-label={t("frame")}
      aria-describedby="find-keys"
      aria-busy={canvas === undefined}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys move the frame
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onKeyDown={(e) => {
        const next = scene && !e.altKey && !e.metaKey && !e.ctrlKey && frameAfterKey(e, scene);
        if (next) {
          e.preventDefault();
          e.stopPropagation();
          onFrame(next);
        }
      }}
    >
      {scene && <span class="find-stage__paper is-checked" style={inPx(scene.place)} />}
      {canvas && scene && size && <Drawing canvas={canvas} scene={scene} size={size} />}
      {scene && <FrameMarks scene={scene} />}
      <span id="find-keys" class="find-only-read">
        {t("frameKeys")}
      </span>
      <Said t={t} frame={frame} />
    </div>
  );
}

/** its size in px, once it is in the page */
function useSize(element: { current: HTMLElement | null }) {
  const [size, setSize] = useState<Size>();
  useLayoutEffect(() => {
    const watched = element.current;
    if (!watched) {
      return undefined;
    }
    const measure = () => setSize({ width: watched.clientWidth, height: watched.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(watched);
    measure();
    return () => observer.disconnect();
  }, []);
  return size;
}

/** the part of the picture that is on the stage, in the points of the screen: a large picture costs no more than a
 *  small one while the frame moves */
function Drawing({ canvas, scene, size }: { canvas: HTMLCanvasElement; scene: Scene; size: Size }) {
  const sheet = useRef<HTMLCanvasElement>(null);
  const { x, y, width, height } = scene.place;
  useLayoutEffect(() => {
    const shown = sheet.current;
    const context = shown?.getContext("2d");
    if (!shown || !context) {
      return;
    }
    const sharpness = window.devicePixelRatio;
    shown.width = Math.round(size.width * sharpness);
    shown.height = Math.round(size.height * sharpness);
    context.scale(sharpness, sharpness);
    context.imageSmoothingQuality = "high";
    context.drawImage(canvas, x, y, width, height);
  }, [canvas, size.width, size.height, x, y, width, height]);
  return <canvas ref={sheet} class="find-stage__picture" />;
}

const inPx = ({ x, y, width, height }: Frame) => ({
  left: `${x}px`,
  top: `${y}px`,
  width: `${width}px`,
  height: `${height}px`,
});

/** px: the corners of a smaller frame are held beside it, or they would cover what is in it */
const SMALL = 72;

/** what is outside the frame is dimmed, and its corners can be held */
function FrameMarks({ scene: { place, frame } }: { scene: Scene }) {
  const box = {
    x: frame.x * place.width,
    y: frame.y * place.height,
    width: frame.width * place.width,
    height: frame.height * place.height,
  };
  const isSmall = Math.min(box.width, box.height) < SMALL;
  return (
    <>
      <span class="find-shade" style={inPx(place)}>
        {!isWhole(frame) && <span style={inPx(box)} />}
      </span>
      <span
        class={isSmall ? "find-frame is-small" : "find-frame"}
        style={inPx({ ...box, x: place.x + box.x, y: place.y + box.y })}
      >
        {CORNERS.map((corner) => (
          <i key={corner} class={`find-frame__corner is-${corner}`} data-corner={corner} />
        ))}
      </span>
    </>
  );
}

/** where the frame is, read out once it rests */
function Said({ t, frame }: Pick<StageProps, "t" | "frame">) {
  const [said, setSaid] = useState("");
  useEffect(() => {
    const inHundredths = (share: number) => Math.round(share * 100);
    const place = {
      x: inHundredths(frame.x),
      y: inHundredths(frame.y),
      width: inHundredths(frame.width),
      height: inHundredths(frame.height),
    };
    const waiting = window.setTimeout(
      () => setSaid(isWhole(frame) ? t("whole") : t("framePlace", place)),
      SAID_AFTER_MS,
    );
    return () => window.clearTimeout(waiting);
  }, [frame]);
  return (
    <span class="find-only-read" role="status">
      {said}
    </span>
  );
}
