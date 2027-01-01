// The bar under a stage: how to move about, what shows on it, and the buttons of the camera.
import type { ReadonlySignal } from "@preact/signals";
import type { FunctionComponent, RefObject } from "preact";
import { t as siteText } from "../../../api";
import { Icon } from "../../../components/Icon";
import { Tearsheet } from "../../../components/Tearsheet";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import type { Translate } from "../../../lib/dict";
import type { SheetSwitch } from "../../../lib/sheet-switch";

/** something that can be left out of the picture */
export interface StageSwitch {
  /** the key of its text */
  text: string;
  isOn: ReadonlySignal<boolean>;
  /** this map has nothing of the kind */
  isOff?: boolean;
  onToggle(): void;
}

/** StageBar's props */
export interface StageBarProps {
  t: Translate;
  hint: string;
  switches: StageSwitch[];
  /** several of them are in a sheet, one stands in the bar */
  sheet?: SheetSwitch;
  /** nothing shows yet */
  isIdle: boolean;
  /** back to how the map opened */
  reset: { text: string; isOff: boolean; run(): void };
  /** undefined while there is no way to come nearer */
  zoomBy: ((factor: number) => void) | undefined;
  /** what fills the screen */
  stage: RefObject<HTMLElement>;
}

/** how a zoom button changes the distance */
const ZOOM_STEP = 0.6;

/** as high as it is from the start */
export const StageBar: FunctionComponent<StageBarProps> = ({
  t,
  hint,
  switches,
  sheet,
  isIdle,
  reset,
  zoomBy,
  stage,
}) => {
  const isFixed = isIdle || !zoomBy;
  const buttons = [
    {
      text: "zoomIn",
      path: "M12 5v14M5 12h14",
      isOff: isFixed,
      run: () => zoomBy?.(ZOOM_STEP),
    },
    { text: "zoomOut", path: "M5 12h14", isOff: isFixed, run: () => zoomBy?.(1 / ZOOM_STEP) },
    {
      text: "fullscreen",
      path: "M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3",
      isOff: isIdle,
      run: () => toggleFull(stage.current),
    },
  ];

  return (
    <div class="map-bar">
      <p class="map-bar__hint">{hint}</p>
      {!sheet && <Switches t={t} switches={switches} />}
      <button type="button" class="chip" disabled={isIdle || reset.isOff} onClick={reset.run}>
        {reset.text}
      </button>
      {sheet && (
        <button
          type="button"
          class="chip map-bar__button"
          aria-haspopup="dialog"
          aria-label={siteText("sheet.filters")}
          title={siteText("sheet.filters")}
          onClick={sheet.open}
        >
          <Icon name="filters" />
        </button>
      )}
      {buttons.map(({ text, path, isOff, run }) => (
        <button
          key={text}
          type="button"
          class="chip map-bar__button"
          disabled={isOff}
          aria-label={t(text)}
          title={t(text)}
          onClick={run}
        >
          <svg class="i" viewBox="0 0 24 24" aria-hidden="true">
            <path d={path} />
          </svg>
        </button>
      ))}
      {sheet && (
        <Tearsheet
          label={siteText("sheet.filters")}
          size="narrow"
          isOpen={sheet.isOpen.value}
          onClose={sheet.close}
        >
          <Switches t={t} switches={switches} />
        </Tearsheet>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  StageBar.displayName = "StageBar";
}

function Switches({ t, switches }: Pick<StageBarProps, "t" | "switches">) {
  return (
    <>
      {switches.map(({ text, isOn, isOff, onToggle }) => (
        <label key={text} class="map-bar__switch">
          {t(text)}
          <ToggleSwitch checked={isOn.value} label={t(text)} disabled={isOff} onToggle={onToggle} />
        </label>
      ))}
    </>
  );
}

function toggleFull(stage: HTMLElement | null) {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else {
    // an iPhone has no full screen for a page's parts
    stage?.requestFullscreen?.().catch(() => {});
  }
}
