// The stage of a model: the player, and how a model gets there, from its light files or from its .glb. The page has the
// lists besides (models.ts); a frame on somebody else's page has one model and nothing else (alone.ts).
import { effect, type ReadonlySignal, signal } from "@preact/signals";
import { loadClipWords } from "../../../lib/character/clip-names";
import type { ClipList } from "../../../lib/character/clips";
import type { ViewHost } from "../../../lib/embed-view";
import { later } from "../../../lib/later";
import type { LightCard } from "../../../lib/light-model/reader";
import { isLikePhone } from "../../../lib/viewer/device";
import { createModelPlayer } from "../../../lib/viewer/player";
import { type Model, openDressed, openModel } from "./figure";
import type { Colour, Form, ListedModel, Unit } from "./files";
import type { Game } from "./games";
import { folderOf, lightFolderOf } from "./library";
import { type LightRequest, openLight } from "./light";
import { createModelPainter } from "./painters";

/** a model on the stage, with what it is in the list */
interface StagedModel extends Model {
  listed: ListedModel;
  unit: Unit;
}

/** what is to stand there */
export interface Wanted {
  model: ListedModel;
  unit: Unit;
  colour: Colour | undefined;
}

interface Options {
  /** "tft/latest" */
  version: string;
  game: Game;
  /** the visitor picked a clip, and it plays */
  onPlay(): void;
  /** the animations of a model with these names in its file */
  clipsOf(model: ListedModel, unit: Unit, names: string[]): ClipList;
}

export function createModelStage(
  { signal: ended, t, toast }: ViewHost,
  { version, game, onPlay, clipsOf }: Options,
) {
  const isPhone = isLikePhone();
  // the first model then does not wait for them
  loadClipWords();
  /** what the graphics card takes, as soon as there is one; nothing on a page that cannot draw */
  const card = later<LightCard | undefined>();
  const player = createModelPlayer<StagedModel>({
    ended,
    loadMotion: ({ name }, model) => model.loadMotion(name),
    onPlay,
    onFailed: ({ label }) => toast(t("clipFailed", { name: label })),
    createPainter: (gl, isLeast) =>
      createModelPainter(gl, {
        game,
        isPhone,
        isLeast,
        onCard: card.resolve,
        onArrived: () => player.refresh(),
      }),
  });
  effect(() => {
    if (!player.canDraw.value) {
      card.resolve(undefined);
    }
  });

  /** loads what `find` gives; the player says so when that is nothing */
  const open = (find: () => Wanted | undefined | Promise<Wanted | undefined>, clip: string) =>
    player.open(async (downloads): Promise<StagedModel | undefined> => {
      const [found] = await Promise.all([find(), loadClipWords()]);
      const file = found?.model.file;
      if (!found || !file) {
        return undefined;
      }

      const { model, unit, colour } = found;
      const size = model.bytes ?? 0;
      const asked = {
        folder: lightFolderOf(version, model.key),
        // a phone shows nothing finer than its blocks
        saved: isPhone ? undefined : { path: `../../models/${file}`, size },
        clipsOf: (names: string[]) => clipsOf(model, unit, names),
        clip: clip || undefined,
        colour: colour?.id ?? "",
        card: card.promise,
        hasSurfaces: game.hasSurfaces ?? false,
      };
      const opened =
        (await openLight(asked, downloads)) ??
        (await openWhole(await downloads.bytes(folderOf(version) + file, size), asked));
      return { ...opened, ...game.poseOf?.(model), listed: model, unit };
    }, clip || undefined);

  return { player, open };
}

/** the paints of the colours that the game has no swatch of, by their ids: the model on the stage has to say them */
export function createPaints(
  player: { model: ReadonlySignal<StagedModel | undefined> },
  form: ReadonlySignal<Form | undefined>,
) {
  const paints = signal<ReadonlyMap<string, string[]>>(new Map());
  effect(() => {
    const model = player.model.value;
    const { colours = [], keys = [] } = form.value ?? {};
    const plain = colours.filter(({ swatch }) => !swatch);
    // the one before stays on the stage until the next one is there
    if (model && keys.includes(model.listed.key) && plain.length > 1) {
      model.paintsOf(plain.map(({ id }) => id)).then((found) => {
        paints.value = new Map([...paints.peek(), ...found]);
      });
    }
  });
  return paints;
}

/** a model without light files, from its .glb */
const openWhole = (bytes: ArrayBuffer, { clipsOf, colour, hasSurfaces }: LightRequest) =>
  hasSurfaces ? openDressed(bytes, clipsOf, colour) : openModel(bytes, clipsOf);
