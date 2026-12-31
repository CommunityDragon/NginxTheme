// Has the names of animations and parts in the visitor's language. The words come with the first model (loadClipWords),
// from a file of that language alone; an English page loads none, and its names stay as they are.
import type { ClipWords } from "./clip-words.ts";
import type { Clip } from "./clips.ts";

/** gives a list of English names back in the visitor's language */
type Translator = (labels: string[]) => string[];

let translate: Translator | undefined;
let loading: Promise<void> | undefined;

/** Loads the words of the page's language, once. Without them the names stay in English: a model does not fail for that */
export function loadClipWords() {
  const { lang } = window.CD;
  loading ??= lang === "en" ? Promise.resolve() : load(lang).catch(() => {});
  return loading;
}

async function load(lang: string) {
  const files = import.meta.glob<ClipWords>(["./words/*.json", "!./words/en.json"], {
    import: "default",
  });
  const [{ translatorTo }, words] = await Promise.all([
    import("./clip-words.ts"),
    files[`./words/${lang}.json`]?.(),
  ]);
  if (words) {
    speakWith(translatorTo(words));
  }
}

/** from now on the names are in another language */
export function speakWith(translator: Translator | undefined) {
  translate = translator;
}

/** names in the visitor's language: "Idle 1" is 待机 1 */
export const localNames = (labels: string[]) => translate?.(labels) ?? labels;

/** gives the clips of a list, which is in the order of their English names, those of the visitor's language */
export function nameClips(clips: Clip[]) {
  const labels = localNames(clips.map(({ label }) => label));
  for (const [place, clip] of clips.entries()) {
    if (labels[place] !== clip.label) {
      clip.english = clip.label;
      clip.label = labels[place];
    }
  }
}
