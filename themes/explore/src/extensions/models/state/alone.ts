// One model without the lists around it, for a frame on somebody else's page (../embed.tsx) and for the preview of its
// file (preview.ts). The short links know a model by its key, which is a few KB. Any other address that the page of the
// models understands (the key of a champion, the number of a little legend, a model that looks like another one) takes
// the list of all of them.
import { effect, signal } from "@preact/signals";
import type { Clip, ClipList } from "../../../lib/character/clips.ts";
import type { EmbedHost } from "../../../lib/embed-view.ts";
import { lookupKey } from "../../../lib/file-library.ts";
import { isMap, mapPageUrl } from "../../../lib/models-url.ts";
import { askForThings } from "../../../lib/one-thing.ts";
import { clipIn, PARAMETERS } from "./address.ts";
import { clipsByName } from "./clips.ts";
import { formOf, type ListedModel, type Unit } from "./files.ts";
import { gameOf } from "./games.ts";
import { createLibrary, lightFolderOf } from "./library.ts";
import { createModelStage, type Wanted } from "./stage.ts";

export function createAlone(host: EmbedHost) {
  const { route, signal: ended, t, stage } = host;
  const version = route.patch || "tft/latest";
  const game = gameOf(version);
  const library = createLibrary(game, version, host);
  /** the key that the address asks for */
  let asked = "";
  /** the id of the colour that it wears, "" for the one it comes in */
  const colour = signal("");
  const name = signal("");

  const { player, open } = createModelStage(host, { version, game, onPlay: writeLook, clipsOf });

  /** the light list says nothing about the animations: then they have the names in the model's file */
  function clipsOf(model: ListedModel, unit: Unit, names: string[]): ClipList {
    const listOf = (one: ListedModel) => game.clipsOf(one, unit, t);
    if (model.animations) {
      return listOf(model);
    }
    const list = clipsByName(model, names, listOf);
    // there is no list to pick from here: without one to stand with it begins with the first
    return { ...list, idle: list.idle ?? list.clips[0] };
  }

  /** shows what the address asks for */
  function start() {
    const { search, hash } = stage.address.now();
    const words = new URLSearchParams(search);
    asked = lookupKey(words.get(PARAMETERS.models) ?? "");
    colour.value = words.get("colour") ?? "";
    name.value = "";
    return load(clipIn(hash));
  }

  const load = (clip: string) =>
    open(async () => {
      const found = asked ? ((await findByKey()) ?? (await findInList())) : undefined;
      if (found) {
        name.value = found.unit.name;
      } else if (await isMap(version, asked)) {
        // a map lies among the models, and another view shows it
        host.leaveFor(mapPageUrl(version, asked));
      }
      return found;
    }, clip);

  async function findByKey(): Promise<Wanted | undefined> {
    const [models, hasLight] = await Promise.all([
      askForThings<ListedModel>({ version, word: "model", keys: [asked] }, ended),
      isThere(`${lightFolderOf(version, asked)}model.bin`),
    ]);
    const [model] = models ?? [];
    return model?.file && hasLight
      ? { model, unit: unitOf(model), colour: { id: colourIn(model), name: "" } }
      : undefined;
  }

  const colourIn = ({ variants = [] }: ListedModel) =>
    variants.find((id) => id === colour.peek()) ?? variants[0] ?? "";

  async function findInList(): Promise<Wanted | undefined> {
    await library.want("models");
    const unit = library.byId.models.value.get(asked);
    const form = unit && formOf(unit, asked);
    if (!unit || !form) {
      return undefined;
    }
    const { model, colours = [] } = form;
    const [whole] =
      (await askForThings<ListedModel>({ version, word: "model", keys: [model.key] }, ended)) ?? [];
    return {
      model: { ...model, animations: whole?.animations },
      unit,
      colour: colours.find(({ id }) => id === colour.peek()) ?? colours[0],
    };
  }

  /** the address has the colour and the clip that plays, unless it is the one that every visitor sees first */
  function writeLook() {
    const words = new URLSearchParams(stage.address.now().search);
    words.delete("colour");
    if (colour.peek()) {
      words.set("colour", colour.peek());
    }
    const clip = player.clip.peek()?.name ?? "";
    const { clips } = player.model.peek() ?? {};
    const picked = new URLSearchParams(!clip || clip === clips?.idle?.name ? {} : { clip });
    stage.address.write(`?${words}${picked.size > 0 ? `#${picked}` : ""}`);
  }

  function pickColour(id: string) {
    colour.value = id;
    writeLook();
  }

  effect(() => {
    const { value: shown } = player.model;
    const id = colour.value || shown?.listed.variants?.[0];
    if (shown && id) {
      shown.wear(id).then(player.redraw);
    }
  });
  start();

  return {
    library,
    player,
    colour,
    name,
    pickColour,
    start,
    clips: (): Clip[] => player.model.value?.clips.clips ?? [],
    retry: () => load(player.clip.peek()?.name ?? clipIn(stage.address.now().hash)),
    // without a name nobody knows the key
    missing: () => t(name.value ? "missing" : "notHere"),
  };
}

/** nothing when the server cannot be asked either: the long way finds out why */
const isThere = (url: string) =>
  fetch(url, { method: "HEAD" }).then(
    ({ ok }) => ok,
    () => false,
  );

/** what the lists would say of it */
const unitOf = (model: ListedModel): Unit => ({
  id: model.key,
  name: model.name ?? model.key,
  lang: "en",
  list: "",
  group: "",
  about: "",
  cost: undefined,
  picture: "",
  page: undefined,
  forms: [{ model, name: "", keys: [model.key] }],
});
