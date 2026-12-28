// The viewer: what is loaded, what plays and what is shown, as signals the components read, and the
// actions behind their buttons. It draws only when something changed: every frame while an animation
// plays, else once after a change.
import { batch, computed, signal } from "@preact/signals";
import type { PageExt } from "../../../api";
import { patchRoot } from "../../../api";
import { loadSkins, type SkinList } from "../../../lib/champion-skins";
import type { Clip } from "../../../lib/character/clips.ts";
import type { Situation } from "../../../lib/character/drivers.ts";
import { durationOf, type Motion, skinMatrices, worldsAt } from "../../../lib/character/motion.ts";
import type { MeshPart } from "../../../lib/character/skn.ts";
import { HttpError } from "../../../lib/localized";
import { type Downloads, startDownloads } from "../../../lib/scene/downloads.ts";
import { offerGlb } from "../../../lib/scene/glb-file.ts";
import { nameHash } from "../../../lib/scene/name-hash.ts";
import { showSubject } from "../../../lib/view-subject";
import { type Picks, picksHash, readPicks, subjectOf } from "./address.ts";
import { boundsOf, FLOOR_HEIGHT } from "./bounds.ts";
import { type Camera, createCamera } from "./camera.ts";
import type { EffectEntry } from "./effects/library.ts";
import type { Moment } from "./effects/player.ts";
import { createEffects } from "./effects.ts";
import { isMoving } from "./materials/shader.ts";
import { loadModel, loadMotion, type Model } from "./model.ts";
import { createRenderer, type Renderer } from "./renderer.ts";
import { makeGlb } from "./save.ts";
import { isShownIn } from "./states.ts";

/** a mesh without a skeleton stays where it is */
const STANDING_STILL = Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
/** the moments of an animation the camera makes room for, from 0 to 1 */
const MOMENTS = [0, 0.25, 0.5, 0.75];
/** the game counts a clip's frames at this rate */
const FRAMES_PER_SECOND = 30;

export type Status = "loading" | "ready" | "missing" | "failed";
export type Viewer = ReturnType<typeof createViewer>;

export function createViewer(ext: PageExt) {
  const subject = subjectOf(ext.route.prefix, location.search);
  const patch = ext.route.patch || ext.route.home;
  const root = `${patchRoot(ext.CD)}game/`;
  const first = readPicks(location.hash);

  const status = signal<Status>("loading");
  /** how far the files of the model on its way are, 0 to 1 */
  const progress = signal(0);
  const model = signal<Model | undefined>(undefined);
  const skins = signal<SkinList | undefined>(undefined);
  const skin = signal(first.skin ?? subject.skin);
  const clip = signal<Clip | undefined>(undefined);
  /** the clip whose file is on its way, for its row in the list */
  const waiting = signal<Clip | undefined>(undefined);
  const motion = signal<Motion | undefined>(undefined);
  const playing = signal(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  const speed = signal(1);
  /** seconds into the animation */
  const time = signal(0);
  /** the parts the visitor switched, by name; the others are as the skin has them */
  const switched = signal<ReadonlyMap<string, boolean>>(new Map());
  const canDraw = signal(true);
  /** off for a look at the effects alone */
  const isModelShown = signal(true);
  /** a download being put together: how many of its animations are in */
  const saving = signal<{ done: number; total: number } | undefined>(undefined);

  const duration = computed(() => (motion.value ? durationOf(motion.value) : 0));
  const isOn = (part: MeshPart) =>
    switched.value.get(part.name) ?? !model.value?.look.hidden.has(part.name.toLowerCase());
  /** the parts to draw now */
  function partsNow() {
    const states = statesAt(time.value);
    return (model.value?.mesh.parts ?? []).filter((part) => {
      const shown = isShownAt(part, time.value);
      return switched.value.has(part.name) ? shown : isShownIn(states, nameHash(part.name), shown);
    });
  }

  /** what the champion does at a time of the animation */
  function situationAt(seconds: number): Situation {
    const shown = new Set(
      model.value?.mesh.parts
        .filter((part) => isShownAt(part, seconds))
        .map(({ name }) => nameHash(name)),
    );
    return {
      clip: clip.value?.name ?? "",
      time: seconds,
      duration: duration.value,
      clock,
      isShown: (part) => shown.has(part),
    };
  }

  /** the skin's states that hold at a time of the animation */
  function statesAt(seconds: number) {
    const now = situationAt(seconds);
    return (model.value?.states ?? []).filter(({ holds }) => holds(now));
  }

  /** a part as the visitor, the skin and the clip have it */
  function isShownAt(part: MeshPart, seconds: number) {
    const name = part.name.toLowerCase();
    const frame = (seconds * FRAMES_PER_SECOND) | 0;
    let shown = isOn(part);
    if (!switched.value.has(part.name) && motion.value) {
      for (const change of clip.value?.partChanges ?? []) {
        if (frame >= change.from && frame <= change.to) {
          shown = (shown || change.shown.includes(name)) && !change.hidden.includes(name);
        }
      }
    }
    return shown;
  }

  const effects = createEffects({
    root,
    character: subject.character,
    signal: ext.signal,
    redraw,
    now: () => momentAt(time.value),
  });

  // ---- loading ----

  let load = new AbortController();
  let downloads: Downloads = startDownloads(load.signal, () => {});
  /** the fitted animations of the model on screen, by clip */
  let motions = new Map<Clip, Promise<Motion>>();
  ext.signal.addEventListener("abort", () => load.abort(), { once: true });

  async function open(picks: Picks & { file?: string }) {
    load.abort();
    load = new AbortController();
    const { signal: stopped } = load;
    const mine = startDownloads(stopped, (share) => {
      progress.value = share;
    });

    batch(() => {
      status.value = "loading";
      progress.value = 0;
    });

    try {
      const loaded = await loadModel(
        {
          root,
          character: subject.character,
          skin: skin.value,
          file: picks.file ?? "",
          form: picks.form ?? "",
        },
        mine,
      );
      const start = loaded && startClip(loaded, picks.clip);
      // the first animation comes with the model, so it never shows its bind pose first
      const fitted =
        loaded?.skeleton && start
          ? await loadMotion(root, start, loaded.skeleton, mine).catch(ignoreUnless(stopped))
          : undefined;
      stopped.throwIfAborted();
      downloads = mine;
      motions = new Map(fitted && start ? [[start, Promise.resolve(fitted)]] : []);
      show(loaded, fitted && start, fitted);
    } catch (error) {
      if (!stopped.aborted) {
        console.error(error);
        status.value = "failed";
      }
    }
  }

  function show(loaded: Model | undefined, start: Clip | undefined, fitted: Motion | undefined) {
    batch(() => {
      status.value = loaded ? "ready" : "missing";
      model.value = loaded;
      switched.value = new Map();
      clip.value = start;
      waiting.value = undefined;
      motion.value = fitted;
      time.value = 0;
    });
    upload();
    frame();
    redraw();
    effects.open(loaded);
  }

  /** the clip in the address, else the one that plays now, else the skin at rest */
  function startClip({ clips: { clips, idle } }: Model, name = clip.value?.name) {
    return clips.find((candidate) => candidate.name === name) ?? idle;
  }

  function motionOf(wanted: Clip) {
    const { skeleton } = model.value as Model;
    let fitted = motions.get(wanted);
    if (fitted === undefined && skeleton) {
      fitted = loadMotion(root, wanted, skeleton, downloads);
      motions.set(wanted, fitted);
      // a failed file may be asked for again
      fitted.catch(() => motions.delete(wanted));
    }
    return fitted as Promise<Motion>;
  }

  async function play(wanted: Clip) {
    waiting.value = wanted;
    const fitted = await motionOf(wanted).catch(() => undefined);
    if (waiting.value !== wanted) {
      return;
    }
    batch(() => {
      waiting.value = undefined;
      if (fitted) {
        clip.value = wanted;
        motion.value = fitted;
        time.value = 0;
      }
    });
    if (fitted) {
      writeAddress();
      redraw();
    } else {
      ext.toast(ext.t("clipFailed", { name: wanted.label }));
    }
  }

  function writeAddress() {
    const { look, looks, clips } = model.value ?? {};
    const picks: Picks = {
      skin: skin.value,
      form: look && look !== looks?.[0] ? look.name : undefined,
      clip: clip.value !== clips?.idle ? clip.value?.name : undefined,
    };
    history.replaceState(history.state, "", picksHash(picks));
  }

  async function pick(picks: Picks) {
    if (picks.skin !== undefined) {
      skin.value = picks.skin;
    }
    await open(picks);
    if (status.value === "ready") {
      writeAddress();
    }
  }

  // ---- drawing ----

  let renderer: Renderer | undefined;
  let camera: Camera | undefined;
  let nextFrame = 0;
  let lastTick = 0;
  /** the slider was moved: the effects have to go there too */
  let hasJumped = false;
  /** seconds of play since the page opened: flames go on when the animation starts again */
  let clock = 0;
  /** where the spot under the model is: x, z and how wide */
  let ground = [0, 0, 1];

  /** draws on the canvas until `gone` */
  function attach(canvas: HTMLCanvasElement, gone: AbortSignal) {
    camera = createCamera(canvas, redraw, gone);
    const start = () => {
      renderer = createRenderer(canvas);
      canDraw.value = renderer !== undefined;
      if (renderer) {
        effects.attach(renderer.gl);
      }
      upload();
      redraw();
    };
    start();
    frame();

    // a phone may take the graphics card away from a page in the background
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault(), { signal: gone });
    canvas.addEventListener("webglcontextrestored", start, { signal: gone });
    const watch = new ResizeObserver(redraw);
    watch.observe(canvas);
    gone.addEventListener("abort", () => {
      watch.disconnect();
      cancelAnimationFrame(nextFrame);
      renderer?.dispose();
      renderer = undefined;
      camera = undefined;
    });
  }

  function upload() {
    if (!renderer || !model.value) {
      return;
    }
    const { mesh, skeleton, textures, solid, dresses } = model.value;
    renderer.setMesh(mesh, skeleton);
    for (const [part, { image }] of textures) {
      renderer.setTexture(part, { image, isSolid: solid.has(part) });
    }
    for (const [part, dress] of dresses) {
      renderer.setDress(part, dress);
    }
  }

  function redraw() {
    if (nextFrame === 0) {
      nextFrame = requestAnimationFrame(tick);
    }
  }

  function tick(now: number) {
    nextFrame = 0;
    const isRunning = playing.value && isAnythingMoving();
    if (isRunning) {
      // a page that was in the background goes on where it was
      const passed = lastTick > 0 ? Math.min(0.1, (now - lastTick) / 1000) : 0;
      moveOn(passed * speed.value);
    } else if (hasJumped) {
      effects.player()?.replay(time.value, momentAt);
    }
    hasJumped = false;
    lastTick = isRunning ? now : 0;
    draw();
    if (isRunning) {
      redraw();
    }
  }

  const isAnythingMoving = () =>
    duration.value > 0 ||
    effects.player()?.isBusy() === true ||
    [...(model.value?.dresses.values() ?? [])].some(({ look, material }) =>
      isMoving(look, material),
    );

  function moveOn(seconds: number) {
    clock += seconds;
    const next = time.value + seconds;
    const isAgain = duration.value > 0 && next >= duration.value;
    time.value = duration.value > 0 ? next % duration.value : 0;
    effects.player()?.move(seconds, momentAt(time.value), isAgain);
  }

  function draw() {
    if (!renderer || !camera) {
      return;
    }
    renderer.draw({
      parts: partsNow(),
      isModelShown: isModelShown.value,
      isGrounded: motion.value !== undefined,
      matrices: matricesAt(time.value),
      view: camera.look(renderer.resize()),
      effects: effects.layers(),
      now: situationAt(time.value),
      ground: { place: ground, tint: [0.1, 0.1, 0.11, 0.1] },
    });
  }

  /** the model at a time of its animation */
  function momentAt(seconds: number): Moment {
    const skeleton = model.value?.skeleton;
    const worlds = skeleton ? worldsAt(skeleton, motion.value, seconds) : [];
    return { clip: clip.value, time: seconds, worlds, states: statesAt(seconds) };
  }

  function matricesAt(seconds: number) {
    const skeleton = model.value?.skeleton;
    return skeleton
      ? skinMatrices(skeleton, worldsAt(skeleton, motion.value, seconds))
      : STANDING_STILL;
  }

  /** looks at the whole of the model as the animation moves it, and puts the spot under it */
  function frame() {
    if (model.value) {
      const poses = MOMENTS.map((moment) => matricesAt(moment * duration.value));
      const floor = motion.value ? FLOOR_HEIGHT : undefined;
      const bounds = boundsOf(model.value, partsNow(), poses, floor);
      const { low, high } = bounds;
      const wide = Math.max(high[0] - low[0], high[2] - low[2]);
      ground = [(low[0] + high[0]) / 2, (low[2] + high[2]) / 2, wide * 0.7];
      camera?.frame(bounds);
    }
  }

  // ---- saving ----

  /** saves the parts as they show now, with the animation that plays or with all of them */
  async function save(which: "one" | "all") {
    const shown = model.value as Model;
    const current = clip.value ? [clip.value] : [];
    const wanted = which === "all" ? shown.clips.clips : current;
    const name = [subject.character || "model", `skin${skin.value}`, shown.look.name]
      .filter(Boolean)
      .join("_");
    const suffix = which === "one" && clip.value ? `_${clip.value.name}` : "";
    const { signal: stopped } = load;
    const onProgress = (done: number) => {
      saving.value = { done, total: wanted.length };
    };

    onProgress(0);
    try {
      const { file, missing } = await makeGlb({
        name,
        model: shown,
        parts: partsNow(),
        clips: wanted,
        motionOf,
        onProgress,
        signal: stopped,
      });
      offerGlb(file, name + suffix);
      if (missing > 0) {
        ext.toast(ext.t("partial", { n: missing }));
      }
    } catch (error) {
      if (!stopped.aborted) {
        console.error(error);
        ext.toast(ext.t("saveFailed"));
      }
    } finally {
      saving.value = undefined;
    }
  }

  // ---- the start ----

  loadSkins(patch, subject.character).then((list) => {
    skins.value = list;
    if (list.owner) {
      showSubject({ name: list.owner, params: {} });
    }
  });
  // ?file= is the mesh until the visitor picks a skin
  open({ ...first, file: first.skin === undefined ? subject.file : "" });

  return {
    character: subject.character,
    status,
    progress,
    model,
    skins,
    skin,
    clip,
    waiting,
    duration,
    playing,
    speed,
    time,
    canDraw,
    isModelShown,
    effects,
    saving,
    isOn,
    attach,
    pick,
    play,
    save,
    redraw,
    retry: () => pick({ skin: skin.value }),
    togglePlay() {
      playing.value = !playing.value;
      redraw();
    },
    seek(to: number) {
      batch(() => {
        playing.value = false;
        time.value = to;
      });
      hasJumped = true;
      redraw();
    },
    /** plays one of the skin's effects over and over, or stops it */
    pickEffect(entry: EffectEntry) {
      playing.value = true;
      effects.pick(entry);
      redraw();
    },
    toggleModel() {
      isModelShown.value = !isModelShown.value;
      redraw();
    },
    toggle(part: MeshPart) {
      switched.value = new Map(switched.value).set(part.name, !isOn(part));
      redraw();
    },
  };
}

/** an error that came because the visitor moved on is passed on; any other counts as "not there" */
const ignoreUnless = (stopped: AbortSignal) => (error: unknown) => {
  stopped.throwIfAborted();
  if (!(error instanceof HttpError)) {
    console.error(error);
  }
  return undefined;
};
