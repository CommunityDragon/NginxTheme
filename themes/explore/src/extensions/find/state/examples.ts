// What to try, while nothing is asked: a few words in the visitor's language, and beside them what the service finds
// for them, so that it is always there and never out of date.
import { signal } from "@preact/signals";
import { type createLibrary, forWords } from "./library";
import type { FoundPicture } from "./service";

/** the pictures beside the words */
export const PICTURES_EACH = 4;

/** undefined while they are on their way, none when the service does not answer */
export type ExamplePictures = Record<string, FoundPicture[] | undefined>;

/** `words` are the examples */
export function createExamples(
  words: string[],
  library: ReturnType<typeof createLibrary>,
  ended: AbortSignal,
) {
  const pictures = signal<ExamplePictures>({});
  let shownGame: string | undefined;

  /** nothing once the service does not answer: it is not asked for the others then */
  async function find(one: string, game: string): Promise<FoundPicture[] | undefined> {
    const asking = forWords(one, game);
    return library.get(asking) ?? library.ask(asking, ended).catch(() => undefined);
  }

  /** asks for those of a game, one after the other, unless they are there */
  async function load(game: string) {
    if (game === shownGame) {
      return;
    }
    shownGame = game;
    pictures.value = {};
    let isAnswering = true;
    for (const one of words) {
      const found: FoundPicture[] | undefined = isAnswering ? await find(one, game) : undefined;
      if (ended.aborted || game !== shownGame) {
        return;
      }
      isAnswering = found !== undefined;
      pictures.value = { ...pictures.peek(), [one]: (found ?? []).slice(0, PICTURES_EACH) };
    }
  }

  return { words, pictures, load };
}
