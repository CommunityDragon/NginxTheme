import type { FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import type { Unit } from "../../../lib/league-units";

/** A model only needs the viewer and the game files after a press. */
export interface UnitModelProps {
  unit: Unit;
  t: Translate;
  patch: string;
}

export const UnitModel: FunctionComponent<UnitModelProps> = ({ unit, t, patch }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    const target = canvas.current;
    if (!target || !attempt) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    setStatus("loading");
    import("../state/unit-model")
      .then(async ({ drawUnit }) => {
        if (!signal.aborted) {
          const result = await drawUnit(target, { patch, character: unit.id }, signal);
          if (!signal.aborted) {
            setStatus(result);
          }
        }
      })
      .catch(() => {
        if (!signal.aborted) {
          setStatus("failed");
        }
      });
    return () => controller.abort();
  }, [attempt, patch, unit.id]);

  return (
    <section class="numbers-card">
      <div class="unit-page__row">
        <button
          class="chip"
          type="button"
          aria-expanded={attempt > 0}
          onClick={() => setAttempt(attempt ? 0 : 1)}
        >
          {t("in3d")}
        </button>
        <a class="chip" href={`/${patch}/game/data/characters/${unit.id}/?view=model`}>
          {unit.key} ↗
        </a>
        <a class="chip" href={`/${patch}/${unit.model}`}>
          .glb
        </a>
      </div>
      {attempt > 0 && (
        <div class="unit-model">
          <canvas ref={canvas} aria-label={unit.name} tabIndex={0} />
          {status !== "ready" && (
            <p role="status">{t(status === "missing" ? "notHere" : status)}</p>
          )}
        </div>
      )}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  UnitModel.displayName = "UnitModel";
}
