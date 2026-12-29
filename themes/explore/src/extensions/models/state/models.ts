// The page's state as signals: which list or unit shows, which of its models is on the stage, and what that
// plays.
import { computed, effect, untracked } from "@preact/signals";
import type { PageExt } from "../../../api";
import { lookupKey } from "../../../lib/file-library";
import { createListState } from "../../../lib/list-state";
import { hasModels } from "../../../lib/tft-models";
import { createVersionChoice } from "../../../lib/version-choice";
import { createModelPlayer } from "../../../lib/viewer/player";
import {
  addressOf,
  FILTERS,
  type Filters,
  isAlike,
  KINDS,
  type Kind,
  type ListName,
  PARAMETERS,
  placeInAddress,
} from "./address";
import { clipsOf } from "./clips";
import { type Model, openModel } from "./figure";
import type { Form, ListedModel, Lists, Unit } from "./files";
import { createLibrary, folderOf } from "./library";
import { entriesOf, type Group, groupsOf } from "./lists";
import { motionOf } from "./motion";

export type ModelsState = ReturnType<typeof createModels>;

export function createModels(ext: PageExt) {
  const version = ext.route.patch || "tft/latest";
  const library = createLibrary(version, ext.signal);
  const units = library.lists.models;

  const list = createListState<Lists, Kind, Filters, Group>(
    {
      library,
      address: { kinds: KINDS, read: placeInAddress, write: addressOf, isAlike },
      parameters: PARAMETERS,
      filters: FILTERS,
      filesOf: () => ["models"],
      filesOfPage: () => [],
      entriesOf: () => entriesOf(units.value, listShown()),
      groupsOf: (entries, { text }) => groupsOf(entries, listShown(), text),
    },
    ext.signal,
  );

  /** the list that shows, or that of the unit that does */
  function listShown(): ListName {
    const { kind } = list.picks.value;
    return kind === "models" ? (list.shown.value?.thing.list ?? "champions") : kind;
  }

  /** the model that the address asks for, else the unit's first */
  const form = computed((): Form | undefined => {
    const forms = list.shown.value?.thing.forms ?? [];
    const key = lookupKey(list.picks.value.key);
    return forms.find(({ keys }) => keys.includes(key)) ?? forms[0];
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
  });

  async function open() {
    const { model } = form.peek() ?? {};
    if (!model) {
      return;
    }
    const url = folderOf(version) + model.file;
    await player.open(
      async (downloads) =>
        model.file ? openModel(await downloads.bytes(url, model.bytes), clipsOf(model)) : undefined,
      list.part.peek() || undefined,
    );
    if (form.peek()?.model === model && player.status.peek() === "ready") {
      writeClip();
    }
  }

  /** the address has the clip that plays, unless it is the one that every visitor sees first */
  function writeClip() {
    const { clips } = player.model.peek() ?? {};
    const clip = player.clip.peek();
    list.pickPart(clip && clip !== clips?.idle ? clip.name : "");
  }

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
    ...library,
    ...list,
    ...createVersionChoice(version, hasModels, list.writeAddress, ext.signal),
    listShown: computed(listShown),
    form,
    player,
    /** another model of the unit: the way back does not go through all of them */
    pickForm(key: string) {
      list.picks.value = { kind: "models", key };
      list.writeAddress();
    },
    /** loads the model again */
    retry: open,
  };
}
