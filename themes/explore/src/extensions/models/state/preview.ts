// The preview of a model's file in the details panel: the model alone (alone.ts). Its name in the visitor's language and
// its colours are from the lists, for which it does not wait.
import { computed } from "@preact/signals";
import type { PageExt, PreviewOptions } from "../../../api";
import { lookupKey } from "../../../lib/file-library";
import { createAlone } from "./alone";
import { type Colour, formOf } from "./files";
import { createPaints } from "./stage";

export type PreviewState = ReturnType<typeof createPreview>;

export function createPreview(ext: PageExt, { address, leave }: PreviewOptions) {
  const alone = createAlone({
    ...ext,
    stage: { address, isClear: false, isAlone: true },
    // the map that it is has a preview of its own
    leaveFor: leave,
  });
  const { player, library, colour: worn } = alone;
  // without them the model is there, and nothing to pick
  library.want("models").catch(() => undefined);

  const key = computed(() => lookupKey(player.model.value?.listed.key ?? ""));
  /** undefined until the lists are there */
  const unit = computed(() => library.byId.models.value.get(key.value));
  const form = computed(() => unit.value && formOf(unit.value, key.value));
  const colour = computed(() => {
    const { colours = [] } = form.value ?? {};
    return colours.find(({ id }) => id === worn.value) ?? colours[0];
  });

  return {
    ...alone,
    unit,
    form,
    colour,
    paints: createPaints(player, form),
    /** its file has more than one */
    hasColours: computed(() => (player.model.value?.listed.variants ?? []).length > 1),
    pickColour: ({ id }: Colour) => alone.pickColour(id === form.peek()?.colours?.[0].id ? "" : id),
    prepareColour: ({ id }: Colour) => player.model.peek()?.prepare(id),
    /** the address asks for another one */
    follow() {
      player.clear();
      alone.start();
    },
  };
}
