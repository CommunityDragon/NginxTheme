// The switch for the effects round the model: what the components read about them, and the viewer's way to
// their code, which loads when the first model is on screen.
import { batch, signal } from "@preact/signals";
import type { EffectEntry } from "../../../lib/effects/library.ts";
import type { PlayMoment } from "../../../lib/viewer/player.ts";
import type { EffectStage } from "./effects/stage.ts";
import type { Model } from "./model.ts";

/** "none" is a skin, or a patch, without effects */
export type EffectStatus = "loading" | "ready" | "none";

/** what the effects need of the viewer */
export interface EffectOptions {
  root: string;
  character: string;
  signal: AbortSignal;
  redraw(): void;
  /** the model as it stands now */
  now(): PlayMoment;
}

export type Effects = ReturnType<typeof createEffects>;

export function createEffects({ redraw, now, ...options }: EffectOptions) {
  // a visitor who saves data asks for them
  const isOn = signal(!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData);
  const status = signal<EffectStatus>("loading");
  const entries = signal<EffectEntry[]>([]);
  /** the one the visitor plays on its own, and the one whose files are on their way */
  const picked = signal<EffectEntry | undefined>(undefined);
  const waiting = signal<EffectEntry | undefined>(undefined);
  let stage: Promise<EffectStage> | undefined;
  let ready: EffectStage | undefined;
  let gl: WebGL2RenderingContext | undefined;
  let model: Model | undefined;

  const loadStage = async () => {
    const { createStage } = await import("./effects/stage.ts");
    ready = createStage({ ...options, onFile: redraw });
    if (gl) {
      ready.attach(gl);
    }
    return ready;
  };

  /** puts the effects of the model's skin on it; the ones of the last model go at once */
  async function open(shown: Model | undefined) {
    model = shown;
    batch(() => {
      status.value = "loading";
      picked.value = undefined;
      waiting.value = undefined;
    });
    if (!shown || !isOn.value) {
      return;
    }
    try {
      stage ??= loadStage();
      const found = await (await stage).open(shown, now());
      if (model === shown) {
        batch(() => {
          entries.value = found;
          status.value = found.length > 0 ? "ready" : "none";
        });
        redraw();
      }
    } catch (error) {
      if (!options.signal.aborted) {
        console.error(error);
        stage = undefined;
        status.value = "none";
      }
    }
  }

  /** plays one effect on its own; the one that plays already stops */
  async function pick(entry: EffectEntry) {
    const wanted = picked.value === entry ? undefined : entry;
    batch(() => {
      picked.value = wanted;
      waiting.value = wanted;
    });
    await ready?.player()?.pick(wanted);
    if (picked.value === wanted) {
      waiting.value = undefined;
      redraw();
    }
  }

  const player = () => (isOn.value ? ready?.player() : undefined);

  return {
    isOn,
    status,
    entries,
    picked,
    waiting,
    open,
    pick,
    player,
    /** what draws them, undefined while there are none */
    layers: () => (player() ? ready : undefined),
    attach(context: WebGL2RenderingContext) {
      gl = context;
      ready?.attach(context);
    },
    toggle() {
      isOn.value = !isOn.value;
      open(model);
      redraw();
    },
  };
}
