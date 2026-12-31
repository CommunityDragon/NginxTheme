// What somebody has picked for the frame, and the line of HTML for that.
import { computed, signal } from "@preact/signals";
import { embedAddress, embedLine } from "../../../lib/embed-address";

/** the site that a page elsewhere has to name: it is not the one that somebody tries this out on */
const SITES = {
  global: "https://explore.communitydragon.org",
  cn: "https://explore.communitydragon.cn",
};

/** the shapes that most pages want, in pixels */
export const SHAPES = [
  { id: "wide", width: 640, height: 360 },
  { id: "square", width: 480, height: 480 },
  { id: "portrait", width: 360, height: 480 },
];

/** smaller than this nothing can be seen, and no page is larger */
export const [LEAST, MOST] = [120, 4000];

export type Ground = "own" | "transparent" | "colour";

export function createFrame(name: string) {
  const { edition, pathname, base } = window.CD;
  const { origin, search, hash } = window.location;
  const size = signal<{ id?: string; width: number; height: number }>(SHAPES[0]);
  const hasControls = signal(true);
  const isTurning = signal(false);
  const ground = signal<Ground>("own");
  const colour = signal("#ffffff");
  const lang = signal("");

  const words = computed(() => {
    const picked = { own: "", transparent: "transparent", colour: colour.value.slice(1) };
    return {
      hasControls: hasControls.value,
      isTurning: isTurning.value,
      background: picked[ground.value],
      lang: lang.value,
    };
  });
  const isLimited = computed(() => size.value.id === undefined);

  return {
    name,
    size,
    hasControls,
    isTurning,
    ground,
    colour,
    lang,
    /** it has a width that somebody typed */
    isLimited,
    /** the frame on this site */
    preview: computed(() => embedAddress(origin + base + pathname + search + hash, words.value)),
    line: computed(() =>
      embedLine({
        address: embedAddress(SITES[edition] + pathname + search + hash, words.value),
        title: name ? `${name} - CommunityDragon` : "CommunityDragon",
        width: size.value.width,
        height: size.value.height,
        isLimited: isLimited.value,
      }),
    ),
  };
}

export type FrameState = ReturnType<typeof createFrame>;

/** a side of the frame as somebody typed it; undefined for what no frame can be */
export function sideOf(typed: string) {
  const side = Math.round(Number(typed));
  return side >= LEAST && side <= MOST ? side : undefined;
}
