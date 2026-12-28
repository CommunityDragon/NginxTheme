// The stage: the canvas the model stands on, with what there is to say about it on top. It is dark in
// either theme, as most effects are light and would not show on white.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { labelOf } from "../../../lib/character/clips";
import type { Translate } from "../../../lib/dict";
import type { Viewer } from "../state/viewer";

/** Stage's props */
export interface StageProps {
  t: Translate;
  viewer: Viewer;
  /** the skin's name, for the canvas's label */
  name: string;
}

/** the canvas, the skin's forms and the messages over it */
export const Stage: FunctionComponent<StageProps> = ({ t, viewer, name }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const gone = new AbortController();
    if (canvas.current) {
      viewer.attach(canvas.current, gone.signal);
    }
    return () => gone.abort();
  }, []);

  return (
    <div class="model-stage dark" aria-busy={viewer.status.value === "loading"}>
      <canvas
        ref={canvas}
        class="model-stage__canvas"
        tabIndex={0}
        aria-label={t("canvas", { name })}
      >
        {t("noWebgl")}
      </canvas>
      <FormTabs t={t} viewer={viewer} />
      <StageMessage t={t} viewer={viewer} />
      <LoadingBar t={t} viewer={viewer} />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Stage.displayName = "Stage";
}

/** the models of a skin that has several, such as Elementalist Lux */
function FormTabs({ t, viewer }: Omit<StageProps, "name">) {
  const { look, looks = [] } = viewer.model.value ?? {};
  if (looks.length < 2) {
    return null;
  }
  return (
    <div class="tabs model-stage__forms" role="group" aria-label={t("forms")}>
      {looks.map((option) => (
        <button
          key={option.name}
          type="button"
          class={option === look ? "on" : ""}
          aria-pressed={option === look}
          onClick={() => viewer.pick({ form: option.name })}
        >
          {option.name ? labelOf(option.name) : t("defaultForm")}
        </button>
      ))}
    </div>
  );
}

/** why there is nothing to see */
function StageMessage({ t, viewer }: Omit<StageProps, "name">) {
  const status = viewer.status.value;
  if (status === "missing" || status === "failed") {
    return (
      <div class="model-stage__message" role="alert">
        <p>{t(status)}</p>
        {status === "failed" && (
          <button type="button" class="chip" onClick={viewer.retry}>
            {t("retry")}
          </button>
        )}
      </div>
    );
  }
  return viewer.canDraw.value ? null : (
    <div class="model-stage__message" role="status">
      <p>{t("noWebgl")}</p>
    </div>
  );
}

/** how far the model on its way is */
function LoadingBar({ t, viewer }: Omit<StageProps, "name">) {
  const isLoading = viewer.status.value === "loading";
  const percent = Math.round(viewer.progress.value * 100);
  return (
    <div class={`model-stage__loading${isLoading ? " is-loading" : ""}`} aria-hidden={!isLoading}>
      <span class="num">{t("loading", { percent })}</span>
      <progress max={100} value={percent} aria-label={t("loading", { percent })} />
    </div>
  );
}
