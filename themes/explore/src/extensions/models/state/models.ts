// The page's state as signals: which list or unit shows, which of its models is on the stage, and what that
// plays.
import { computed, effect, signal, untracked } from "@preact/signals";
import type { PageExt } from "../../../api";
import { lookupKey } from "../../../lib/file-library";
import { later } from "../../../lib/later";
import type { LightCard } from "../../../lib/light-model/reader";
import { createListState } from "../../../lib/list-state";
import { hasModels, isMap, mapPageUrl } from "../../../lib/models-url";
import { createVersionChoice } from "../../../lib/version-choice";
import { createModelPlayer } from "../../../lib/viewer/player";
import { createModelAddress, type Filters, type Kind, lookIn, PARAMETERS, partOf } from "./address";
import { type Model, openDressed, openModel } from "./figure";
import type { Colour, Form, ListedModel, Lists, Unit } from "./files";
import { gameOf, type ModelList } from "./games";
import { createLibrary, folderOf, lightFolderOf } from "./library";
import { type LightRequest, openLight } from "./light";
import { entriesOf, type Group, groupsOf } from "./lists";
import { createModelPainter } from "./painters";

export type ModelsState = ReturnType<typeof createModels>;

export function createModels(ext: PageExt) {
  const version = ext.route.patch || "tft/latest";
  const game = gameOf(version);
  const library = createLibrary(game, version, ext);
  const units = library.lists.models;
  const { filters, ...address } = createModelAddress(game.lists);

  const list = createListState<Lists, Kind, Filters, Group>(
    {
      library,
      address,
      parameters: PARAMETERS,
      filters,
      filesOf: () => ["models"],
      filesOfPage: () => [],
      entriesOf: () => entriesOf(units.value, listShown().id),
      groupsOf: (entries, place) => groupsOf(entries, listShown(), library.headings.value, place),
    },
    ext.signal,
  );

  /** a map lies among the models, and has a page of its own: a link to its file goes on to that one */
  const mayBeMap = signal(true);
  const { key: asked } = list.picks.peek();
  isMap(version, asked).then((isOne) => {
    if (ext.signal.aborted) {
      return;
    }
    if (isOne) {
      location.replace(mapPageUrl(version, asked.toLowerCase()));
    } else {
      mayBeMap.value = false;
    }
  });
  const status = computed(() =>
    list.status.value === "none" && mayBeMap.value ? "waiting" : list.status.value,
  );

  /** the list that shows, or that of the unit that does */
  function listShown(): ModelList {
    const { kind } = list.picks.value;
    const id = kind === "models" ? list.shown.value?.thing.list : kind;
    return game.lists.find((one) => one.id === id) ?? game.lists[0];
  }

  /** the model that the address asks for, else the unit's first */
  const form = computed((): Form | undefined => {
    const forms = list.shown.value?.thing.forms ?? [];
    const key = lookupKey(list.picks.value.key);
    return forms.find(({ keys }) => keys.includes(key)) ?? forms[0];
  });

  /** what is picked on the page: the colour and the animation */
  const look = computed(() => lookIn(list.part.value));
  /** undefined for a model that has only one */
  const colour = computed((): Colour | undefined => {
    const { colours = [] } = form.value ?? {};
    return colours.find(({ id }) => id === look.value.colour) ?? colours[0];
  });

  // ---- the stage ----

  const isPhone = matchMedia("(pointer: coarse)").matches;
  /** what the graphics card takes, as soon as there is one; nothing on a page that cannot draw */
  const card = later<LightCard | undefined>();
  const player = createModelPlayer<Model>({
    ended: ext.signal,
    loadMotion: ({ name }, model) => model.loadMotion(name),
    onPlay: writeClip,
    onFailed: ({ label }) => ext.toast(ext.t("clipFailed", { name: label })),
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

  async function open() {
    const { model } = form.peek() ?? {};
    const unit = list.shown.peek()?.thing;
    if (!model || !unit) {
      return;
    }

    const { file, bytes: size = 0 } = model;
    const clips = game.clipsOf(model, unit, ext.t);
    const clipName = look.peek().clip || undefined;
    const start = clips.clips.find(({ name }) => name === clipName) ?? clips.idle;
    await player.open(async (downloads): Promise<Model | undefined> => {
      if (!file) {
        return undefined;
      }
      const asked = {
        folder: lightFolderOf(version, model.key),
        // a phone shows nothing finer than its blocks
        saved: isPhone ? undefined : { path: `../../models/${file}`, size },
        clips,
        clip: start?.name,
        colour: colour.peek()?.id ?? "",
        card: card.promise,
        hasSurfaces: game.hasSurfaces ?? false,
      };
      const opened =
        (await openLight(asked, downloads)) ??
        (await openWhole(await downloads.bytes(folderOf(version) + file, size), asked));
      return { ...opened, ...game.poseOf?.(model) };
    }, clipName);

    if (form.peek()?.model === model && player.status.peek() === "ready") {
      writeClip();
    }
  }

  /** the address has the clip that plays, unless it is the one that every visitor sees first */
  function writeClip() {
    const { clips } = player.model.peek() ?? {};
    const clip = player.clip.peek();
    writeLook(colour.peek(), clip && clip !== clips?.idle ? clip.name : "");
  }

  /** the colour that a model comes in has no address of its own */
  function writeLook(worn: Colour | undefined, clip: string) {
    const isFirst = worn === form.peek()?.colours?.[0];
    list.pickPart(partOf({ colour: worn && !isFirst ? worn.id : "", clip }));
  }

  effect(() => {
    const id = colour.value?.id;
    if (player.model.value && id) {
      player.model.value.wear(id).then(player.redraw);
    }
  });

  /** the paints of the colours that the game has no swatch of, by their ids */
  const paints = signal<ReadonlyMap<string, string[]>>(new Map());
  effect(() => {
    const model = player.model.value;
    const plain = untracked(() => form.value?.colours ?? []).filter(({ swatch }) => !swatch);
    if (model && plain.length > 1) {
      model.paintsOf(plain.map(({ id }) => id)).then((found) => {
        paints.value = new Map([...paints.peek(), ...found]);
      });
    }
  });

  let staged: { unit?: Unit; model?: ListedModel } = {};
  effect(() => {
    const next = { unit: list.shown.value?.thing, model: form.value?.model };
    const before = staged;
    staged = next;
    untracked(() => {
      // another unit starts with an empty stage; the forms of one follow each other on it
      if (next.unit !== before.unit) {
        player.clear();
      }
      if (next.model !== before.model) {
        open();
      }
    });
  });

  return {
    game,
    ...library,
    ...list,
    status,
    ...createVersionChoice(version, hasModels, list.writeAddress, ext.signal),
    listShown: computed(listShown),
    form,
    colour,
    paints,
    player,
    pickColour: (picked: Colour) => writeLook(picked, look.peek().clip),
    /** unpacks a colour that the pointer is over */
    prepareColour: ({ id }: Colour) => player.model.peek()?.prepare(id),
    /** another model of the unit: the way back does not go through all of them */
    pickForm(key: string) {
      list.picks.value = { kind: "models", key };
      list.writeAddress();
    },
    /** loads the model again */
    retry: open,
  };
}

/** a model without light files, from its .glb */
const openWhole = (bytes: ArrayBuffer, { clips, colour, hasSurfaces }: LightRequest) =>
  hasSurfaces ? openDressed(bytes, clips, colour) : openModel(bytes, clips);
