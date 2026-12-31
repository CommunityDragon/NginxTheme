// One screen while its page is open: its file, what is drawn of it, and what the visitor marked, opened and hid. All of
// it is gone when the page is left.
import { batch, computed, effect, signal } from "@preact/signals";
import { interfaceFile } from "../../../lib/interface-url.ts";
import { createOneFile } from "../../../lib/one-file.ts";
import { askService } from "../../../lib/service.ts";
import { newPage } from "../../../lib/view-pages.ts";
import { partIn, pickOf } from "./address.ts";
import type { Part, Scene, ScreenFile } from "./files.ts";
import type { InterfaceState } from "./interface.ts";
import {
  firstState,
  isBlank,
  isPartOn,
  isSceneOn,
  type Looking,
  openedIn,
  shownIn,
  stateUnder,
  UNTOUCHED,
} from "./opening.ts";
import { createPictures } from "./pictures.ts";
import { boxOf, isDrawn, overlapOf, type Placed, planOf, withParents } from "./plan.ts";

export type OpenScreen = ReturnType<typeof openScreen>;

/** where the panel of a part lies over the page (screen.css) */
const NARROW = "(max-width: 860px)";

const NOTHING: ReadonlyMap<string, never> = new Map<string, never>();

/** another value for one of the names */
const withOne = <Value>(map: ReadonlyMap<string, Value>, name: string, value: Value) =>
  new Map([...map, [name, value]]);

/** `id` is the screen's; `close` ends what runs for it */
export function openScreen(state: InterfaceState, id: string) {
  const closing = new AbortController();
  const ended = AbortSignal.any([state.ended, closing.signal]);
  const pictures = createPictures(state.folder, ended);
  const file = createOneFile(async () => {
    const url = interfaceFile(state.folder, `screens/${id}.json`);
    const [screen] = await Promise.all([askService<ScreenFile>(url, ended), state.words.load()]);
    return screen;
  }, ended);

  const plan = computed(() => file.content.value && planOf(file.content.value));
  const opened = computed(() => (plan.value ? openedIn(plan.value) : new Set<string>()));

  /** what the visitor picked. A screen of which nothing shows until the game needs it starts with everything */
  const pickedAll = signal<boolean | undefined>(undefined);
  const isAll = computed(
    () => pickedAll.value ?? (plan.value !== undefined && isBlank(plan.value, opened.value)),
  );
  const scenes = signal<ReadonlyMap<string, boolean>>(NOTHING);
  const parts = signal<ReadonlyMap<string, boolean>>(NOTHING);
  /** the states that the visitor picked for buttons, and the button under the pointer */
  const states = signal<ReadonlyMap<string, string>>(NOTHING);
  const touched = signal<{ button: Part; pointer: "hover" | "clicked" } | undefined>(undefined);
  /** the id of the part under the pointer, on the screen or in the list */
  const hovered = signal("");

  /** the look of the button under the pointer, once its pictures are there: until then it stays as it was */
  const underPointer = computed(() => {
    const { button, pointer } = touched.value ?? {};
    if (!button || !pointer || states.value.has(button.id)) {
      return undefined;
    }
    const name = stateUnder(button, pointer);
    const needed = (button.states?.[name] ?? []).flatMap(
      (part) => plan.value?.byId.get(part)?.part.picture ?? [],
    );
    return { id: button.id, name, needed };
  });
  const looking = computed((): Looking => {
    const { id: button, name, needed } = underPointer.value ?? {};
    const isThere = pictures.arrived.value >= 0 && needed?.every(pictures.isDone);
    return {
      isAll: isAll.value,
      scenes: scenes.value,
      parts: parts.value,
      states: button && name && isThere ? withOne(states.value, button, name) : states.value,
    };
  });
  const shown = computed(() =>
    plan.value ? shownIn(plan.value, opened.value, looking.value) : [],
  );
  /** the stage starts there: what the page shows before anything is turned by hand, as far as a monitor has it */
  const start = computed(() => {
    if (!plan.value) {
      return undefined;
    }
    const { width: w, height: h } = plan.value;
    const seen = shownIn(plan.value, opened.value, { ...UNTOUCHED, isAll: isAll.value });
    const box = boxOf(seen.flatMap((placed) => placed.box ?? []));
    return box && (overlapOf(box, { x: 0, y: 0, w, h }) ?? box);
  });
  const picked = computed(() => plan.value?.byId.get(partIn(state.part.value)));

  /** the lists of pictures say how each is cut */
  const isReady = computed(() => plan.value !== undefined && state.loaded.value.has("pictures"));
  const stopWanting = effect(() => {
    if (isReady.value) {
      const drawn = shown.value.flatMap(({ part }) => part.picture ?? []);
      pictures.want([...drawn, ...(underPointer.value?.needed ?? [])]);
    }
  });

  /** the browser's history has an entry for the panel, which on a phone lies over the page */
  let hasEntry = false;

  const isOpen = (scene: Scene) =>
    plan.value !== undefined && isSceneOn(plan.value, scene, opened.value, looking.value);

  function turnScene(scene: Scene) {
    if (!plan.value) {
      return;
    }
    const isOn = !isOpen(scene);
    // it shows only with those that it opens with
    const all = isOn ? withParents(plan.value, scene) : [scene];
    scenes.value = new Map([...scenes.value, ...all.map((one) => [one.id, isOn] as const)]);
  }

  function turnPart(placed: Placed) {
    const isOn = isPartOn(placed, looking.value) && isOpen(placed.scene);
    batch(() => {
      parts.value = withOne(parts.value, placed.part.id, !isOn);
      if (!isOn && !isOpen(placed.scene)) {
        turnScene(placed.scene);
      }
    });
  }

  return {
    id,
    ended,
    file,
    pictures,
    plan,
    opened,
    shown,
    start,
    isReady,
    isAll,
    picked,
    hovered,
    touched,
    isOpen,
    isShown: (placed: Placed) =>
      isOpen(placed.scene) &&
      isPartOn(placed, looking.value) &&
      (isDrawn(placed) || !placed.part.hidden),
    /** something was opened or hidden by hand */
    isTurned: computed(() => scenes.value.size + parts.value.size + states.value.size > 0),
    stateOf: (button: Part) => looking.value.states.get(button.id) ?? firstState(button),
    turnScene,
    turnPart,
    pickState(button: Part, name: string) {
      states.value = withOne(states.value, button.id, name);
    },
    /** as the game opens it, or everything at once; what was turned by hand is as before */
    showAll(isEverything: boolean) {
      batch(() => {
        pickedAll.value = isEverything;
        scenes.value = NOTHING;
        parts.value = NOTHING;
        states.value = NOTHING;
      });
    },
    /** marks a part, "" for none. On a phone it opens over the page, and Back closes it */
    pick(part: string) {
      const isPicked = state.part.peek() !== "";
      if (!isPicked) {
        hasEntry = part !== "" && matchMedia(NARROW).matches;
        if (hasEntry) {
          newPage();
        }
      } else if (part === "" && hasEntry) {
        window.history.back();
        return;
      }
      state.pickPart(pickOf(part));
    },
    close() {
      stopWanting();
      closing.abort();
    },
  };
}
