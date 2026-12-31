// The stage that a screen is drawn on, with the marks on it: what is under the pointer and what is picked. The buttons
// that zoom are beside it, so that they cover nothing.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { InterfaceState } from "../state/interface";
import type { OpenScreen } from "../state/open-screen";
import type { Placed } from "../state/plan";
import { createStage, type Stage } from "../state/stage";
import { sizeOf } from "./tiles";

/** ScreenStage's props */
export interface ScreenStageProps {
  state: InterfaceState;
  screen: OpenScreen;
}

/** dark on both themes, as the game is behind it; it has its size from the start */
export const ScreenStage: FunctionComponent<ScreenStageProps> = ({ state, screen }) => {
  const { t } = state;
  const view = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<Stage>();
  useLayoutEffect(() => {
    if (view.current && paper.current && canvas.current) {
      const elements = { stage: view.current, paper: paper.current, canvas: canvas.current };
      setStage(createStage(elements, { screen, state }));
    }
  }, [screen]);
  const hovered = screen.plan.value?.byId.get(screen.hovered.value);

  const theStage = (
    <div class="screen-stage dark">
      <div
        ref={view}
        class={hovered ? "screen-stage__view is-over" : "screen-stage__view"}
        role="application"
        aria-label={t("stage")}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrows move it, + and - zoom, 0 goes back
        tabIndex={0}
      >
        <div ref={paper} class="screen-stage__paper">
          <canvas ref={canvas} />
          {stage && (
            <>
              <Mark stage={stage} placed={hovered} look="is-hovered" />
              <Mark stage={stage} placed={screen.picked.value} look="is-picked" />
            </>
          )}
        </div>
      </div>
      {hovered && (
        <p class="screen-stage__caption">
          <code>{hovered.part.id}</code>
          {hovered.box && <span class="num">{sizeOf(hovered.box.w, hovered.box.h)}</span>}
          <PictureName state={state} placed={hovered} />
        </p>
      )}
      <Message state={state} screen={screen} />
    </div>
  );
  return (
    <>
      {theStage}
      <Zoom state={state} stage={stage} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ScreenStage.displayName = "ScreenStage";
}

function PictureName({ state, placed }: { state: InterfaceState; placed: Placed }) {
  const picture = state.byId.pictures.value.get(placed.part.picture ?? "");
  return picture ? <span>{picture.name}</span> : null;
}

/** an outline around a part; it stands by what the canvas was drawn with, and moves with it */
function Mark({ stage, placed, look }: { stage: Stage; placed?: Placed; look: string }) {
  const { x, y, scale } = stage.drawn.value;
  if (!placed?.box) {
    return null;
  }
  const { box } = placed;
  return (
    <span
      class={`screen-mark ${look}`}
      style={{
        left: `${box.x * scale + x}px`,
        top: `${box.y * scale + y}px`,
        width: `${box.w * scale}px`,
        height: `${box.h * scale}px`,
      }}
    />
  );
}

function Zoom({ state, stage }: { state: InterfaceState; stage?: Stage }) {
  const { t } = state;
  const buttons = [
    { icon: "minus", title: t("smaller"), onClick: stage?.smaller },
    { icon: "plus", title: t("larger"), onClick: stage?.larger },
    { icon: "fit", title: t("fitted"), onClick: stage?.toStart },
    { icon: "screen", title: t("wholeScreen"), onClick: stage?.toWhole },
  ];
  return (
    <div class="tabs screen-zoom">
      {buttons.map(({ icon, title, onClick }) => (
        <button key={icon} type="button" title={title} aria-label={title} onClick={onClick}>
          <Icon name={icon} class="sm" />
        </button>
      ))}
    </div>
  );
}

/** why there is nothing to see, and what helps */
function Message({ state, screen }: ScreenStageProps) {
  const { t } = state;
  const { file, pictures, isReady, shown, isAll } = screen;
  if (file.status.value === "failed" || file.status.value === "none") {
    return (
      <div class="screen-stage__message" role="status">
        <p>{t(file.status.value === "none" ? "notHere" : "failed")}</p>
        {file.status.value === "failed" && (
          <button type="button" class="btn primary" onClick={file.want}>
            {t("again")}
          </button>
        )}
      </div>
    );
  }

  if (isReady.value && shown.value.length === 0) {
    return (
      <div class="screen-stage__message" role="status">
        <p>{t(isAll.value ? "nothingDrawn" : "nothingOpen")}</p>
        {!isAll.value && (
          <button type="button" class="btn primary" onClick={() => screen.showAll(true)}>
            {t("everything")}
          </button>
        )}
      </div>
    );
  }

  const lost = pictures.failed.value.size;
  return lost > 0 && pictures.missing.value === 0 ? (
    <p class="screen-stage__lost" role="status">
      <span>{t("picturesLost", { n: lost })}</span>
      <button type="button" class="chip" onClick={pictures.again}>
        {t("again")}
      </button>
    </p>
  ) : null;
}
