// The stage of a 3D view: the canvas the model stands on, with what there is to say about it on top. It is
// dark in either theme, as most effects are light and would not show on white. Its styles are in
// styles/model-views.css, and `t` has the view's own words for it.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Translate } from "../lib/dict";
import type { ModelPlayer } from "../lib/viewer/player";

/** ModelStage's props */
export interface ModelStageProps {
  t: Translate;
  player: ModelPlayer;
  /** what stands on it, for the canvas's label */
  name: string;
  /** the forms of the model, when it has several */
  forms?: StageForms;
  onRetry: () => void;
}

/** what can be picked over the canvas */
export interface StageForms {
  options: { id: string; name: string; lang?: string }[];
  picked: string | undefined;
  onPick: (id: string) => void;
}

/** the canvas, the model's forms and the messages over it */
export const ModelStage: FunctionComponent<ModelStageProps> = (props) => {
  const { t, player, name, forms, onRetry } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const gone = new AbortController();
    if (canvas.current) {
      player.attach(canvas.current, gone.signal);
    }
    return () => gone.abort();
  }, []);

  return (
    <div class="model-stage dark" aria-busy={player.status.value === "loading"}>
      <canvas
        ref={canvas}
        class="model-stage__canvas"
        tabIndex={0}
        aria-label={t("canvas", { name })}
      >
        {t("noWebgl")}
      </canvas>
      {forms && forms.options.length > 1 && <FormTabs label={t("forms")} forms={forms} />}
      <StageMessage t={t} player={player} onRetry={onRetry} />
      <LoadingBar t={t} player={player} />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ModelStage.displayName = "ModelStage";
}

function FormTabs({ label, forms }: { label: string; forms: StageForms }) {
  const { options, picked, onPick } = forms;
  return (
    <div class="tabs model-stage__forms" role="group" aria-label={label}>
      {options.map(({ id, name, lang }) => (
        <button
          key={id}
          type="button"
          class={id === picked ? "on" : ""}
          aria-pressed={id === picked}
          lang={lang}
          onClick={() => onPick(id)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

/** why there is nothing to see */
function StageMessage({ t, player, onRetry }: Pick<ModelStageProps, "t" | "player" | "onRetry">) {
  const status = player.status.value;
  if (status === "missing" || status === "failed") {
    return (
      <div class="model-stage__message" role="alert">
        <p>{t(status)}</p>
        {status === "failed" && (
          <button type="button" class="chip" onClick={onRetry}>
            {t("retry")}
          </button>
        )}
      </div>
    );
  }
  return player.canDraw.value ? null : (
    <div class="model-stage__message" role="status">
      <p>{t("noWebgl")}</p>
    </div>
  );
}

/** how far the model on its way is */
function LoadingBar({ t, player }: Pick<ModelStageProps, "t" | "player">) {
  const isLoading = player.status.value === "loading";
  const percent = Math.round(player.progress.value * 100);
  return (
    <div class={`model-stage__loading${isLoading ? " is-loading" : ""}`} aria-hidden={!isLoading}>
      <span class="num">{t("loading", { percent })}</span>
      <progress max={100} value={percent} aria-label={t("loading", { percent })} />
    </div>
  );
}
