// What a skin has of its own: its voice, its sounds, its recall and other animations, its effects. The files of the game
// decide it, and cdragon/skin-assets/<champion>.json below a patch has it for all skins of a champion, with the skin
// that one takes the others from.
import { effect, type ReadonlySignal, signal } from "@preact/signals";
import { loadClipWords, localNames } from "../../../lib/character/clip-names.ts";
import { isHash, labelOf, nameOfFile, wordsOf } from "../../../lib/character/clips.ts";
import { onceByName } from "../../../lib/once-each.ts";
import { askService } from "../../../lib/service.ts";
import type { Listed, ListedSkin } from "./files.ts";
import { ownKindsIn } from "./patches.ts";

/** an animation that the champion does not have without the skin */
export interface OwnClip {
  /** what the animation graph calls it, "{36eede9f}" when nobody knows the name */
  name: string;
  file: string;
  /** the number of the skin that has the file */
  skin: number;
  /** the clips with a name that play it */
  playedBy: string[];
}

/** what the files say about a skin or one of its forms */
export interface SkinAssets {
  id: number;
  /** "voice", "sounds", "recall", "animations", "effects", "icons" */
  own: string[];
  /** what it takes from another skin than the champion's first look */
  borrowed: { skin: number; parts: string[] }[];
  /** left out before 9.7, whose files do not say it */
  animations?: OwnClip[];
  /** the pictures of its abilities, for the few that have their own */
  icons: string[];
}

/** the skins of a champion by their numbers */
type AssetsById = ReadonlyMap<string, SkinAssets>;

const NONE: AssetsById = new Map();

/** some clips of a skin that are parts of one thing, "Dance" */
export interface ClipLink {
  label: string;
  /** the one to play, as the address of the 3D page has it */
  clip: string;
}

/** what a skin has of its own, or from one other skin */
export interface AssetGroup {
  /** the number of the other one, "" for its own */
  from: string;
  /** "voice", "sounds" and so on; the animations stand for themselves */
  parts: string[];
  /** how many files of animations */
  count: number;
  clips: ClipLink[];
}

/** loads the file of a champion when one of the skins shows. The answer is undefined until it is there; a patch
 *  without it has nothing to say */
export function createSkinAssets(
  version: string,
  shown: ReadonlySignal<Listed | undefined>,
  ended: AbortSignal,
) {
  const hasFiles = ownKindsIn(version).length > 0;
  const champions = signal<ReadonlyMap<string, AssetsById>>(new Map());

  const want = onceByName(async (champion: string) => {
    const file = `/${version}/cdragon/skin-assets/${champion}.json`;
    const [skins] = await Promise.all([
      askService<{ skins: SkinAssets[] }>(file, ended).then(
        (answer) => answer.skins,
        () => [],
      ),
      // the names of the animations do not change later
      loadClipWords(),
    ]);
    const byId = new Map(skins.map((skin) => [String(skin.id), skin]));
    champions.value = new Map([...champions.peek(), [champion, byId]]);
  });

  effect(() => {
    const listed = shown.value;
    if (hasFiles && listed?.kind === "skins") {
      want(listed.thing.champion);
    }
  });

  return ({ champion }: ListedSkin) => (hasFiles ? champions.value.get(champion) : NONE);
}

/** they have a line of their own */
const IN_CLIPS = ["recall", "animations"];

/** what its page says about a skin: first what is its own, then what it has from which other skin */
export function groupsOfAssets(assets: SkinAssets, champion: string): AssetGroup[] {
  const { id, own, borrowed, animations = [] } = assets;
  const sources = [
    { from: "", parts: own, clips: animations.filter(({ skin }) => skin === id) },
    ...borrowed
      // nearly every skin takes one or two effects from somewhere
      .filter(({ parts }) => !own.includes("effects") || parts.some((part) => part !== "effects"))
      .map(({ skin, parts }) => ({
        from: String(skin),
        parts,
        clips: animations.filter((clip) => clip.skin === skin),
      })),
  ];
  return sources
    .filter(({ parts }) => parts.length > 0)
    .map(({ from, parts, clips }) => ({
      from,
      parts: parts.filter((part) => !IN_CLIPS.includes(part)),
      count: new Set(clips.map(({ file }) => file)).size,
      clips: clipLinks(clips, champion),
    }));
}

/** what players look for first; the others follow by name */
const ASKED = [/^recall/, /^(?:dance|joke|taunt|laugh)/, /homeguard/, /^(?:death|respawn)/];

function placeOfWord(word: string) {
  const place = ASKED.findIndex((pattern) => pattern.test(word.toLowerCase()));
  return place < 0 ? ASKED.length : place;
}

/** "Dance" of "Dance intro" and "Dance loop"; the spells are apart */
function mainWord(name: string) {
  const words = wordsOf(name);
  if (/homeguard/i.test(words)) {
    return "Homeguard";
  }
  return /^spell \d/i.exec(words)?.[0] ?? words.split(" ")[0];
}

/** "fd958d2d608aea0a": a file whose name nobody has found yet */
const NAMELESS = /^[\da-f]{16}$/;

/** the clips of a skin as links, one for all that begin with the same word; those that nobody has a name for are only
 *  counted */
function clipLinks(clips: OwnClip[], champion: string): ClipLink[] {
  const names = new Map<string, Set<string>>();
  /** what the 3D page has to look for, by the name that a file without one goes under */
  const clipOf = new Map<string, string>();
  for (const { name, file, playedBy } of clips) {
    const known = isHash(name) ? playedBy : [name, ...playedBy];
    const all = known.length > 0 ? known : [nameOfFile(file, champion)];
    if (known.length === 0) {
      if (NAMELESS.test(all[0])) {
        continue;
      }
      clipOf.set(all[0], name);
    }
    const word = mainWord(all[0]);
    const group = names.get(word) ?? new Set();
    for (const one of all.filter((other) => mainWord(other) === word)) {
      group.add(one);
    }
    names.set(word, group);
  }

  const links = [...names]
    .map(([word, group]) => {
      const inOrder = [...group].sort((one, other) => one.length - other.length);
      const best = inOrder.find((name) => wordsOf(name) === word) ?? inOrder[0];
      return {
        word,
        label: labelOf(inOrder.length === 1 ? best : word),
        clip: clipOf.get(best) ?? best,
      };
    })
    .sort(
      (one, other) =>
        placeOfWord(one.word) - placeOfWord(other.word) ||
        one.word.localeCompare(other.word, "en", { numeric: true }),
    );
  const labels = localNames(links.map(({ label }) => label));
  return links.map(({ clip }, place) => ({ clip, label: labels[place] }));
}
