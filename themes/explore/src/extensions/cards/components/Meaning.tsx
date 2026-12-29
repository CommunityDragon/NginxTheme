// What a keyword or a term means, beside the word that was pressed. The browser closes it on a press
// elsewhere, on Escape and on Back.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import type { CardsState } from "../state/cards";
import { thingOf } from "../state/library";
import { langOf } from "../state/names";
import { CardText } from "./CardText";

/** Meaning's props */
export interface MeaningProps {
  t: Translate;
  state: CardsState;
}

const EDGE = 12;

/** a page that a finger pushed comes to rest a little after the press on a word */
const REST_MS = 150;

/** under the word, or over it when there is no room */
function place(box: HTMLElement, button: HTMLElement) {
  const word = button.getBoundingClientRect();
  const { width, height } = box.getBoundingClientRect();
  const isUnder = word.bottom + height + EDGE * 2 <= window.innerHeight || word.top < height;
  const left = Math.min(word.left - EDGE, window.innerWidth - width - EDGE);
  box.style.left = `${Math.max(EDGE, left)}px`;
  box.style.top = `${isUnder ? word.bottom + 8 : word.top - height - 8}px`;
}

/** one for the whole page */
export const Meaning: FunctionComponent<MeaningProps> = ({ t, state }) => {
  const box = useRef<HTMLDivElement>(null);
  /** the word whose meaning a press just closed: that press does not open it again */
  const closed = useRef<{ button?: HTMLElement; at: number }>({ at: 0 });
  const asked = state.asked.value;
  const word = thingOf(state, "keywords", asked?.id);

  useLayoutEffect(() => {
    if (!asked || !box.current) {
      return;
    }
    const isSame = closed.current.button === asked.button;
    if (isSame && performance.now() - closed.current.at < 400) {
      state.asked.value = undefined;
      return;
    }
    box.current.showPopover();
    place(box.current, asked.button);

    // it belongs to its word, which moves away
    const opened = performance.now();
    const follow = () => {
      if (box.current && performance.now() - opened < REST_MS) {
        place(box.current, asked.button);
      } else {
        box.current?.hidePopover();
      }
    };
    window.addEventListener("scroll", follow, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", follow, { capture: true });
  }, [asked]);

  const source = pictureOf(state.version, word?.icon ?? null, 80);
  return (
    <div
      ref={box}
      popover="auto"
      class="meaning"
      role="dialog"
      aria-label={word?.name}
      onBeforeToggle={(event) => {
        if (event.newState === "closed") {
          closed.current = { button: state.asked.peek()?.button, at: performance.now() };
        }
      }}
      onToggle={(event) => {
        if (event.newState === "closed" && !box.current?.matches(":popover-open")) {
          state.asked.value = undefined;
        }
      }}
    >
      {word && (
        <>
          <h3 lang={langOf(state, word.name)}>
            {source && <img src={source} alt="" width={26} height={26} />}
            {word.name}
          </h3>
          <CardText t={t} state={state} text={word} />
        </>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Meaning.displayName = "Meaning";
}
