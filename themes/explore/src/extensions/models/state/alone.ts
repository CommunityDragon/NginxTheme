// One model without the lists around it, for a frame on somebody else's page (../embed.tsx). The short links know a
// model by its key, which is a few KB. Any other address that the page of the models understands (the key of a
// champion, the number of a little legend, a model that looks like another one) takes the list of all of them.
import { effect, signal } from "@preact/signals";
import type { Clip, ClipList } from "../../../lib/character/clips.ts";
import type { EmbedHost } from "../../../lib/embed-view.ts";
import { lookupKey } from "../../../lib/file-library.ts";
import { isMap, mapPageUrl } from "../../../lib/models-url.ts";
import { askForThings } from "../../../lib/one-thing.ts";
import { type Look, PARAMETERS } from "./address.ts";
import { clipsByName } from "./clips.ts";
import type { ListedModel, Unit } from "./files.ts";
import { gameOf } from "./games.ts";
import { createLibrary, lightFolderOf } from "./library.ts";
import { createModelStage, type Wanted } from "./stage.ts";

export function createAlone(host: EmbedHost) {
  const { route, signal: ended, t, stage } = host;
  const version = route.patch || "tft/latest";
  const game = gameOf(version);
  const { search, hash } = stage.address.now();
  const query = new URLSearchParams(search);
  const asked = lookupKey(query.get(PARAMETERS.models) ?? "");
  const first: Look = {
    colour: query.get("colour") ?? "",
    clip: new URLSearchParams(hash.replace(/^#/, "")).get("clip") ?? "",
  };
  const name = signal("");

  const { player, open } = createModelStage(host, { version, game, onPlay: writeClip, clipsOf });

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

  const load = (clip = first.clip) =>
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
    variants.find((id) => id === first.colour) ?? variants[0] ?? "";

  async function findInList(): Promise<Wanted | undefined> {
    const library = createLibrary(game, version, host);
    await library.want("models");
    const unit = library.byId.models.value.get(asked);
    const form = unit?.forms.find(({ keys }) => keys.includes(asked)) ?? unit?.forms[0];
    if (!unit || !form) {
      return undefined;
    }
    const { model, colours = [] } = form;
    const [whole] =
      (await askForThings<ListedModel>({ version, word: "model", keys: [model.key] }, ended)) ?? [];
    return {
      model: { ...model, animations: whole?.animations },
      unit,
      colour: colours.find(({ id }) => id === first.colour) ?? colours[0],
    };
  }

  /** the address has the clip that plays, unless it is the one that every visitor sees first */
  function writeClip() {
    const clip = player.clip.peek()?.name ?? "";
    const { clips } = player.model.peek() ?? {};
    const picked = new URLSearchParams(clip === clips?.idle?.name ? {} : { clip });
    stage.address.write(`${search}${picked.size > 0 ? `#${picked}` : ""}`);
  }

  effect(() => {
    const { value: shown } = player.model;
    if (shown && first.colour) {
      shown.wear(first.colour).then(player.redraw);
    }
  });
  load();

  return {
    player,
    name,
    clips: (): Clip[] => player.model.value?.clips.clips ?? [],
    retry: () => load(player.clip.peek()?.name),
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
