// The canvas that a screen is drawn on. It is larger than what shows of it, so that there is something at its edges
// while a finger moves it, and is drawn again only when something changed.
import { effect, signal } from "@preact/signals";
import { buttonAt, createSeeker } from "./hit.ts";
import type { InterfaceState } from "./interface.ts";
import type { OpenScreen } from "./open-screen.ts";
import { type Camera, type Paints, paint } from "./painter.ts";
import { cameraFor, type Size, watchPanZoom, ZOOM_STEP } from "./pan-zoom.ts";
import type { Box } from "./plan.ts";

export type Stage = ReturnType<typeof createStage>;

/** how much of the stage's width and height the canvas has besides it, on each side */
const BESIDE = 0.25;
/** a phone with three points to each of the page's draws two of them: nobody sees the third one */
const MOST_POINTS = 2;
/** pictures that arrive are drawn together */
const TOGETHER_MS = 120;
/** so long the first ones may take to come all at once */
const PATIENCE_MS = 700;

interface Elements {
  /** what shows */
  stage: HTMLElement;
  /** what moves: the canvas with the marks on it */
  paper: HTMLElement;
  canvas: HTMLCanvasElement;
}

/** draws a screen until its page is left */
export function createStage(
  { stage, paper, canvas }: Elements,
  { screen, state }: { screen: OpenScreen; state: InterfaceState },
) {
  const { ended, pictures } = screen;
  const context = canvas.getContext("2d");
  /** where the camera is, and where it was when the canvas was drawn: the marks stand by that */
  let camera: Camera = { x: 0, y: 0, scale: 1 };
  const drawn = signal(camera);

  const size = signal<Size>({ width: 0, height: 0 });
  let points = 1;
  let isMoved = false;
  let isTouching = false;

  /** nothing is drawn before the first pictures are there, or it is clear that they take longer */
  let isWaiting = true;
  let frame = 0;
  let later = 0;
  let patience = 0;

  const pictureOf = (id: string) => state.byId.pictures.peek().get(id.toLowerCase());
  const whole = (): Box => {
    const { width = 1, height = 1 } = screen.plan.peek() ?? {};
    return { x: 0, y: 0, w: width, h: height };
  };

  function draw() {
    frame = 0;
    const plan = screen.plan.peek();
    const isEarly = isWaiting && pictures.missing.peek() > 0;
    if (!context || !plan || !screen.isReady.peek() || isEarly || ended.aborted) {
      return;
    }
    isWaiting = false;

    const { width, height } = size.peek();
    const paints: Paints = {
      pictureOf,
      pictures,
      texts: state.words.texts.peek(),
      font: getComputedStyle(canvas).fontFamily,
    };
    const onPaper = {
      scale: camera.scale * points,
      x: (camera.x + width * BESIDE) * points,
      y: (camera.y + height * BESIDE) * points,
    };

    context.clearRect(0, 0, canvas.width, canvas.height);
    paint(context, screen.shown.peek(), onPaper, paints);
    drawn.value = camera;
    paper.style.transform = "";
  }

  const drawSoon = () => {
    frame ||= requestAnimationFrame(draw);
  };

  /** shifts what is drawn, until it is drawn again */
  function move(to: Camera, isOver: boolean) {
    camera = to;
    setMoved(true);
    if (isOver) {
      drawSoon();
      return;
    }
    const share = camera.scale / drawn.peek().scale;
    const x = camera.x - drawn.peek().x * share;
    const y = camera.y - drawn.peek().y * share;
    paper.style.transform = `translate(${x}px, ${y}px) scale(${share})`;
  }

  /** as long as it stands as it opened, a finger that goes up or down scrolls the page */
  function setMoved(value: boolean) {
    isMoved = value;
    stage.style.touchAction = value ? "none" : "";
  }

  /** everything of it on the stage, or what the page opened with */
  function show(box: Box | undefined, isStart = false) {
    move(cameraFor(box ?? whole(), size.peek()), true);
    setMoved(!isStart);
  }

  function measure() {
    const { clientWidth: width, clientHeight: height } = stage;
    points = Math.min(MOST_POINTS, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * (1 + 2 * BESIDE) * points);
    canvas.height = Math.round(height * (1 + 2 * BESIDE) * points);
    size.value = { width, height };
    if (!isMoved) {
      camera = cameraFor(screen.start.peek() ?? whole(), size.peek());
    }
    drawSoon();
  }
  const sizes = new ResizeObserver(measure);
  sizes.observe(stage);

  /** the place on the screen that a point of the stage shows */
  const unitsAt = ({ x, y }: { x: number; y: number }): [number, number] => [
    (x - camera.x) / camera.scale,
    (y - camera.y) / camera.scale,
  ];
  const seek = createSeeker({ pictures, pictureOf });
  const stops = [
    effect(() => {
      if (screen.isReady.value && !isMoved && size.peek().width > 0) {
        camera = cameraFor(screen.start.value ?? whole(), size.peek());
        patience ||= window.setTimeout(() => {
          isWaiting = false;
          drawSoon();
        }, PATIENCE_MS);
      }
    }),
    // what shows, and the words on it
    effect(() => {
      if (screen.isReady.value && screen.shown.value && state.words.texts.value) {
        drawSoon();
      }
    }),
    effect(() => {
      const isAllThere = pictures.missing.value === 0;
      if (pictures.arrived.value > 0) {
        later ||= window.setTimeout(
          () => {
            later = 0;
            drawSoon();
          },
          isAllThere ? 0 : TOGETHER_MS,
        );
      }
    }),
  ];

  const partAt = (at: { x: number; y: number }) => seek(screen.shown.peek(), unitsAt(at));
  function touch(at: { x: number; y: number } | undefined, pointer: "hover" | "clicked") {
    const plan = screen.plan.peek();
    const button = at && plan && buttonAt(plan, screen.shown.peek(), unitsAt(at));
    const before = screen.touched.peek();
    if (button !== before?.button || (button && before?.pointer !== pointer)) {
      screen.touched.value = button && { button, pointer };
    }
  }

  const toStart = () => show(screen.start.peek(), true);
  const { zoomBy } = watchPanZoom(
    stage,
    {
      whole,
      size: () => size.peek(),
      camera: () => camera,
      onMove: move,
      onHover(at) {
        if (!isTouching) {
          touch(at, "hover");
          screen.hovered.value = (at && partAt(at)?.part.id) ?? "";
        }
      },
      onPress(at) {
        isTouching = true;
        touch(at, "clicked");
      },
      onRelease(at, isTap) {
        isTouching = false;
        const found = isTap ? partAt(at) : undefined;
        touch(matchMedia("(hover: hover)").matches ? at : undefined, "hover");
        if (isTap) {
          screen.pick(found?.part.id ?? "");
        }
      },
      onReset: toStart,
    },
    ended,
  );

  ended.addEventListener("abort", () => {
    for (const stop of stops) {
      stop();
    }
    sizes.disconnect();
    cancelAnimationFrame(frame);
    window.clearTimeout(later);
    window.clearTimeout(patience);
    canvas.width = 0;
    canvas.height = 0;
  });

  return {
    drawn,
    size,
    larger: () => zoomBy(ZOOM_STEP),
    smaller: () => zoomBy(1 / ZOOM_STEP),
    toStart,
    toWhole: () => show(undefined),
  };
}
