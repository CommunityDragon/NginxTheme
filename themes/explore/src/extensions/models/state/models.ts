// The page's state as signals: which list or unit shows, which of its models is on the stage, and what that
// plays.
import { computed, effect, signal, untracked } from "@preact/signals";
import type { PageExt } from "../../../api";
import type { Clip, ClipList } from "../../../lib/character/clips";
import { lookupKey } from "../../../lib/file-library";
import { createListState } from "../../../lib/list-state";
import { hasModels, isMap, mapPageUrl } from "../../../lib/models-url";
import { pageUrl } from "../../../lib/page-url";
import { createVersionChoice } from "../../../lib/version-choice";
import { createModelAddress, type Filters, type Kind, lookIn, PARAMETERS, partOf } from "./address";
import { clipsByName } from "./clips";
import type { Colour, Form, ListedModel, Lists, Unit } from "./files";
import { gameOf, type ModelList } from "./games";
import { createLibrary } from "./library";
import { entriesOf, type Group, groupsOf } from "./lists";
import { createModelStage } from "./stage";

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
      location.replace(pageUrl(mapPageUrl(version, asked.toLowerCase())));
    } else {
      mayBeMap.value = false;
    }
  });
  const status = computed(() =>
    list.status.value === "none" && mayBeMap.value ? "waiting" : list.status.value,
  );

  /** the list that shows, or that of the unit that does */
  function listShown(): ModelList {
    const kind = list.list.value;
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

  const { player, open: put } = createModelStage(ext, {
    version,
    game,
    onPlay: writeClip,
    clipsOf,
  });

  /** The animations of a model with these names in its file, which is all there is until its details have come: the
   *  model does not wait for those */
  function clipsOf(model: ListedModel, unit: Unit, names: string[]): ClipList {
    const details = library.detailsOf(model)?.model;
    const listOf = (one: ListedModel) => game.clipsOf(one, unit, ext.t);
    return details ? listOf(details) : clipsByName(model, names, listOf);
  }

  /** what the model on the stage can play, undefined as long as its details are on their way */
  const clips = computed((): Clip[] | undefined => {
    const { clips: early, listed, unit } = player.model.value ?? {};
    if (!early || !listed || !unit || early.clips.length === 0) {
      return early?.clips;
    }
    const names = early.clips.map(({ name }) => name);
    return library.detailsOf(listed) && clipsOf(listed, unit, names).clips;
  });

  async function open() {
    const { model } = form.peek() ?? {};
    const unit = list.shown.peek()?.thing;
    if (!model || !unit) {
      return;
    }

    library.wantDetails(model);
    await put(() => ({ model, unit, colour: colour.peek() }), look.peek().clip);

    if (form.peek()?.model === model && player.status.peek() === "ready") {
      writeClip();
    }
  }

  /** the address has the clip that plays, unless it is the one that every visitor sees first */
  function writeClip() {
    const { name = "" } = player.clip.peek() ?? {};
    const first = player.model.peek()?.clips.idle?.name;
    writeLook(colour.peek(), name === first ? "" : name);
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

  /** the folder with the pictures that the model wears; undefined until it is found */
  const textures = signal<string | undefined>(undefined);
  effect(() => {
    const model = form.value?.model;
    const { pictures } = (model && library.detailsOf(model)?.model) ?? {};
    const gone = new AbortController();
    textures.value = undefined;
    if (pictures) {
      import("./textures")
        .then(({ findTextures }) =>
          findTextures(version, { pictures, project: game.project }, gone.signal),
        )
        .then((address) => {
          textures.value = gone.signal.aborted ? undefined : address;
        })
        // without the link the page has all else
        .catch(() => undefined);
    }
    return () => gone.abort();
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
    /** the address of a model does not say which list it is from */
    close: () => list.close(listShown().id),
    status,
    ...createVersionChoice(version, hasModels, list.writeAddress, ext.signal),
    listShown: computed(listShown),
    form,
    colour,
    paints,
    textures,
    player,
    clips,
    toast: ext.toast,
    pickColour: (picked: Colour) => writeLook(picked, look.peek().clip),
    /** unpacks a colour that the pointer is over */
    prepareColour: ({ id }: Colour) => player.model.peek()?.prepare(id),
    /** another model of the unit: the way back does not go through all of them */
    pickForm(key: string) {
      list.correct({ kind: "models", key });
    },
    /** loads the model again */
    retry: open,
  };
}
