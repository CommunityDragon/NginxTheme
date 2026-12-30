// The page's state as signals: which list or unit shows, which of its models is on the stage, and what that
// plays.
import { computed, effect, signal, untracked } from "@preact/signals";
import type { PageExt } from "../../../api";
import { lookupKey } from "../../../lib/file-library";
import { createListState } from "../../../lib/list-state";
import { hasModels, isMap, mapPageUrl } from "../../../lib/models-url";
import { createVersionChoice } from "../../../lib/version-choice";
import { createModelPlayer } from "../../../lib/viewer/player";
import { createModelAddress, type Filters, type Kind, lookIn, PARAMETERS, partOf } from "./address";
import { type Model, openDressed, openModel } from "./figure";
import type { Colour, Form, ListedModel, Lists, Unit } from "./files";
import { gameOf, type ModelList } from "./games";
import { createLibrary, folderOf } from "./library";
import { entriesOf, type Group, groupsOf } from "./lists";
import { motionOf } from "./motion";
import { createSurfacePainter } from "./painter";
import { paintsOf } from "./paints";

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

  const player = createModelPlayer<Model>({
    ended: ext.signal,
    async loadMotion({ name }, { file, skeleton }) {
      const animation = file.json.animations?.find((one) => one.name === name);
      if (!animation || !skeleton) {
        throw new Error(`no animation ${name}`);
      }
      return motionOf(file, animation, skeleton.joints);
    },
    onPlay: writeClip,
    onFailed: ({ label }) => ext.toast(ext.t("clipFailed", { name: label })),
    createPainter: game.hasSurfaces
      ? (gl) => createSurfacePainter(gl, { hasContours: !game.hasNoContours })
      : undefined,
  });

  async function open() {
    const { model } = form.peek() ?? {};
    const unit = list.shown.peek()?.thing;
    if (!model || !unit) {
      return;
    }

    const url = folderOf(version) + model.file;
    await player.open(async (downloads) => {
      if (!model.file) {
        return undefined;
      }
      const bytes = await downloads.bytes(url, model.bytes);
      const clips = game.clipsOf(model, unit, ext.t);
      if (!game.hasSurfaces) {
        return openModel(bytes, clips);
      }
      const dressed = await openDressed(bytes, clips, colour.peek()?.id ?? "");
      return { ...dressed, ...game.poseOf?.(model) };
    }, look.peek().clip || undefined);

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
    const { outfit } = player.model.value ?? {};
    const id = colour.value?.id;
    if (outfit && id) {
      outfit.wear(id).then(player.redraw);
    }
  });

  /** the paints of the colours that the game has no swatch of, by their ids */
  const paints = signal<ReadonlyMap<string, string[]>>(new Map());
  effect(() => {
    const model = player.model.value;
    const plain = untracked(() => form.value?.colours ?? []).filter(({ swatch }) => !swatch);
    if (model?.outfit && plain.length > 1) {
      paintsOf(
        model,
        plain.map(({ id }) => id),
      ).then((found) => {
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
    prepareColour: ({ id }: Colour) => player.model.peek()?.outfit?.prepare(id),
    /** another model of the unit: the way back does not go through all of them */
    pickForm(key: string) {
      list.picks.value = { kind: "models", key };
      list.writeAddress();
    },
    /** loads the model again */
    retry: open,
  };
}
