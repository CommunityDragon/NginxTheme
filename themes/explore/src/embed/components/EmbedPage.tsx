// All that is in the frame: the stage, what one needs over it, and the link to the full page.
import { type ReadonlySignal, useSignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Translate } from "../../lib/dict";
import type { EmbedWords } from "../../lib/embed-address";
import type { EmbedView } from "../../lib/embed-view";
import { type Hint, shareGestures } from "../../lib/gestures";
import { turnSlowly } from "../state/turning";
import { EmbedControls } from "./EmbedControls";
import { EmbedNotice } from "./EmbedNotice";

/** EmbedPage's props */
export interface EmbedPageProps {
  t: Translate;
  view: EmbedView;
  words: EmbedWords;
  /** the address of the full page with what shows now */
  fullPage: ReadonlySignal<string>;
  /** the stage has its place on the graphics card (state/sight.ts) */
  isAwake: ReadonlySignal<boolean>;
  /** a short line, "" for none */
  line: ReadonlySignal<string>;
  say(line: string): void;
}

/** the controls stay for so long after the last move of the mouse or press of a finger */
const CONTROLS_STAY = 3000;

const HINTS: Record<Hint, string> = { wheel: "wheel", fingers: "fingers" };

/** the whole frame */
export const EmbedPage: FunctionComponent<EmbedPageProps> = ({
  t,
  view,
  words,
  fullPage,
  isAwake,
  line,
  say,
}) => {
  const page = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const isUsed = useSignal(false);
  const { Stage, status, oneFinger, turnBy } = view;

  useEffect(() => {
    if (!stage.current) {
      return;
    }
    shareGestures(stage.current, {
      oneFinger,
      isAlone: window.parent === window,
      onRefused: (hint) => say(t(HINTS[hint])),
    });
    if (words.isTurning) {
      const isReady = () => status.peek().kind === "ready" && isAwake.peek();
      turnSlowly(stage.current, { isReady, turnBy });
    }
  }, []);

  const hide = useRef(0);
  const show = () => {
    isUsed.value = true;
    clearTimeout(hide.current);
    hide.current = window.setTimeout(leave, CONTROLS_STAY);
  };
  const leave = () => {
    isUsed.value = false;
  };

  return (
    <div
      ref={page}
      class={`embed-page${isUsed.value ? " is-used" : ""}`}
      onPointerMove={show}
      onPointerDown={show}
      onPointerLeave={(e) => e.pointerType === "mouse" && leave()}
    >
      <div ref={stage} class="embed-page__stage">
        {isAwake.value && <Stage />}
      </div>
      <EmbedNotice t={t} status={status.value} retry={view.retry} />
      <a
        class="embed-page__link"
        href={fullPage}
        target="_blank"
        rel="noopener"
        title={t("open")}
        aria-label={t("open")}
      >
        CommunityDragon
      </a>
      {words.hasControls && <EmbedControls t={t} view={view} page={page} />}
      <p class={`embed-page__line${line.value ? " is-shown" : ""}`} role="status">
        {line}
      </p>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  EmbedPage.displayName = "EmbedPage";
}
