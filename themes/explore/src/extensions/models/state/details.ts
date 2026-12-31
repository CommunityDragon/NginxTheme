// What the light list leaves out about a model: what its animations are called, and what the game plays them for. The
// short links have everything about one model. Where they do not answer, the whole list has it.
import { signal } from "@preact/signals";
import { wholeModelList } from "../../../lib/models-url.ts";
import { onceByName } from "../../../lib/once-each.ts";
import { askForThings } from "../../../lib/one-thing.ts";
import { askService } from "../../../lib/service.ts";
import type { ListedModel } from "./files.ts";

/** what looking for a model came to */
export interface Answer {
  /** none when it is not to be had */
  model: ListedModel | undefined;
}

export type Details = ReturnType<typeof createDetails>;

export function createDetails(version: string, ended: AbortSignal) {
  const answers = signal<ReadonlyMap<string, Answer>>(new Map());
  /** the whole list, once the links have failed: it has every other model too */
  let whole: Promise<ListedModel[]> | undefined;

  const note = (key: string, model?: ListedModel) => {
    answers.value = new Map([...answers.peek(), [key, { model }]]);
  };

  async function loadWhole() {
    const list = await askService<{ models: ListedModel[] }>(wholeModelList(version), ended);
    return list.models;
  }

  async function find(key: string) {
    const asked = { version, word: "model", keys: [key] };
    const found = whole ? undefined : await askForThings<ListedModel>(asked, ended);
    if (found) {
      return found[0];
    }
    whole ??= loadWhole();
    try {
      return (await whole).find((model) => model.key === key);
    } catch (error) {
      whole = undefined;
      throw error;
    }
  }

  const load = onceByName(async (key: string) => note(key, await find(key)));

  return {
    /** undefined while it is on its way */
    of: (key: string) => answers.value.get(key),
    /** asks for it, once unless that fails */
    want: (key: string) => load(key).catch(() => note(key)),
  };
}
