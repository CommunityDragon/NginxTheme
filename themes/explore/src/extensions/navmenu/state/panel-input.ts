// The desktop popup's input: opens on hover (mouse) or click, closes on leave, outside press or
// Esc; arrows and Tab move through it.
import { spendTap } from "../../../lib/close-outside";
import type { Panel } from "./panel";
import type { Toggle } from "./phone-sheet";
import type { Popup } from "./popup";

/** a click this soon after hover opened the panel was the pointer on its way to click: it stays */
const HOVER_CLICK_GRACE_MS = 400;

/** what the panel's input works on */
export interface InputDeps {
  popup: Popup;
  panel: Panel;
  /** the menu button: on a phone it toggles the sheet instead */
  menuButton: HTMLElement | null;
  phone: MediaQueryList;
  toggle: Toggle;
  /** aborted when the extension turns off: every listener goes with it */
  signal: AbortSignal;
}

/** moves focus from trigger `from` (an index) to the next one in the bar (direction 1) or the
 *  previous one (-1) */
type Step = (from: number, direction: number) => void;

/** what a trigger's listeners work on */
interface TriggerDeps {
  panel: Panel;
  hover: HoverOpening;
  step: Step;
  toggle: Toggle;
  signal: AbortSignal;
  /** on a phone the menu button opens the sheet: it is no menubar trigger then */
  isSheetButton: (trigger: HTMLElement) => boolean;
}

/** registers the listeners; returns openHovered, for a trigger already under the pointer */
export function panelInput({ popup, panel, menuButton, phone, toggle, signal }: InputDeps) {
  const hover = hoverOpening(panel);
  const step = stepper(popup.triggers, panel);
  const isSheetButton = (trigger: HTMLElement) => trigger === menuButton && phone.matches;
  const triggerDeps: TriggerDeps = { panel, hover, step, toggle, signal, isSheetButton };
  popup.triggers.forEach((trigger, i) => {
    listenTrigger(trigger, i, triggerDeps);
  });

  listenPopupPointer(popup.positioner, panel);
  listenPanelKeys(popup, panel, step);
  listenClosers(popup, panel, signal);

  return () => openHovered(popup.triggers, panel, hover);
}

/** when hover last opened a panel */
interface HoverOpening {
  /** opens panel i as hover does */
  show(i: number): void;
  /** hover opened it within the grace time */
  isRecent(): boolean;
}

function hoverOpening(panel: Panel): HoverOpening {
  let openedAt = 0;
  return {
    show(i) {
      openedAt = Date.now();
      panel.show(i);
    },
    isRecent: () => Date.now() - openedAt <= HOVER_CLICK_GRACE_MS,
  };
}

// the next (or previous) visible trigger in the bar, its panel open if one is: Left/Right on a
// trigger, or past a panel's edge column
function stepper(triggers: HTMLElement[], panel: Panel): Step {
  return (from, direction) => {
    const visible = triggers.filter((candidate) => candidate.offsetParent);
    const position = visible.indexOf(triggers[from]);
    const next = visible[(position + direction + visible.length) % visible.length];
    if (!next) {
      return;
    }
    next.focus();
    if (panel.current >= 0) {
      panel.show(triggers.indexOf(next));
    }
  };
}

/** a trigger's hover, click and keys */
function listenTrigger(trigger: HTMLElement, i: number, deps: TriggerDeps) {
  const { panel, hover, signal } = deps;
  trigger.addEventListener(
    "pointerenter",
    (e) => {
      if (e.pointerType === "mouse") {
        hoverTrigger(i, panel, hover);
      }
    },
    { signal },
  );

  trigger.addEventListener(
    "pointerleave",
    (e) => {
      if (e.pointerType === "mouse") {
        panel.later();
      }
    },
    { signal },
  );

  trigger.addEventListener(
    "click",
    (e) => {
      if (deps.isSheetButton(trigger)) {
        // a keyboard press (no pointer) moves focus into the sheet, and back to the button on close
        deps.toggle(undefined, e.detail === 0);
      } else {
        clickTrigger(i, panel, hover);
      }
    },
    { signal },
  );

  trigger.addEventListener(
    "keydown",
    (e) => {
      // the sheet's button, not a menubar trigger
      if (!deps.isSheetButton(trigger)) {
        keyOnTrigger(e, i, deps);
      }
    },
    { signal },
  );
}

/** the pointer onto trigger i: another panel open moves over at once, none opens after a delay */
function hoverTrigger(i: number, panel: Panel, hover: HoverOpening) {
  panel.cancel();
  if (panel.current < 0) {
    panel.soon(() => hover.show(i));
  } else if (panel.current === i) {
    // its own panel: kept, a pending close dropped
    panel.show(i);
  } else {
    hover.show(i);
  }
}

/** a click opens trigger i's panel, or closes it unless hover has only just opened it */
function clickTrigger(i: number, panel: Panel, hover: HoverOpening) {
  if (panel.current === i && !hover.isRecent()) {
    panel.hide();
  } else {
    panel.show(i);
  }
}

/** Down (or Tab into its open panel) goes into the panel; Left/Right step along the bar */
function keyOnTrigger(e: KeyboardEvent, i: number, { panel, step }: TriggerDeps) {
  const key = e.key;
  const isTabIntoPanel = key === "Tab" && !e.shiftKey && panel.current === i;
  if (key === "ArrowDown" || isTabIntoPanel) {
    e.preventDefault();
    panel.show(i);
    panel.links()[0]?.focus();
  } else if (isSideArrow(key)) {
    e.preventDefault();
    step(i, arrowDirection(key));
  }
}

function isSideArrow(key: string) {
  return key === "ArrowRight" || key === "ArrowLeft";
}

function arrowDirection(key: string) {
  return key === "ArrowRight" ? 1 : -1;
}

/** the pointer over the popup keeps it; leaving it closes it after the delay (the popup is the
 *  extension's own box: it goes with it) */
function listenPopupPointer(positioner: HTMLElement, panel: Panel) {
  positioner.addEventListener("pointerenter", () => panel.keep());
  positioner.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") {
      panel.later();
    }
  });
}

/** the open panel as the keys move through it */
interface OpenPanel {
  /** its trigger's index */
  index: number;
  trigger: HTMLElement;
  links: HTMLElement[];
  /** the focused link's index, -1 for none */
  focused: number;
  columns: number;
}

/** keys in the open panel: the two-column panels move like the grid they are, Up/Down by a row,
 *  Left/Right by a column; Tab keeps the bar's order */
function listenPanelKeys(popup: Popup, panel: Panel, step: Step) {
  popup.positioner.addEventListener("keydown", (e) => {
    if (panel.current < 0) {
      return;
    }
    const open = openPanel(popup, panel.current, panel.links());
    const key = e.key;
    if (key === "ArrowDown" || key === "ArrowUp") {
      e.preventDefault();
      moveByRow(open, key);
    } else if (isSideArrow(key) && open.focused >= 0) {
      e.preventDefault();
      moveByColumn(open, arrowDirection(key), step);
    } else if (key === "Tab") {
      tabAcrossPanel(e, open, panel);
    }
  });
}

function openPanel({ triggers, panels }: Popup, index: number, links: HTMLElement[]): OpenPanel {
  return {
    index,
    trigger: triggers[index],
    links,
    focused: links.indexOf(document.activeElement as HTMLElement),
    columns: getComputedStyle(panels[index]).gridTemplateColumns.split(" ").length || 1,
  };
}

/** a row down or up; above the first row is the trigger */
function moveByRow({ trigger, links, focused, columns }: OpenPanel, key: string) {
  const rowStep = key === "ArrowDown" ? columns : -columns;
  const target = focused < 0 ? 0 : focused + rowStep;
  if (target < 0) {
    trigger?.focus();
  } else {
    links[Math.min(target, links.length - 1)]?.focus();
  }
}

/** a column over; past the edge column (or the last link), the next trigger in the bar */
function moveByColumn(open: OpenPanel, direction: number, step: Step) {
  const { links, focused, columns } = open;
  const column = focused % columns;
  const isPastEdge =
    column + direction < 0 || column + direction >= columns || !links[focused + direction];
  if (isPastEdge) {
    step(open.index, direction);
  } else {
    links[focused + direction].focus();
  }
}

// the panel lives at the end of <body>: keep Tab order as if it sat after its trigger
function tabAcrossPanel(e: KeyboardEvent, { trigger, links, focused }: OpenPanel, panel: Panel) {
  if (e.shiftKey && focused <= 0) {
    e.preventDefault();
    trigger?.focus();
  } else if (!e.shiftKey && focused === links.length - 1) {
    // back on the trigger, the browser's own Tab carries on to whatever follows it
    trigger?.focus();
    panel.hide();
  }
}

/** Esc, a press outside, a resize or a followed link closes the panel */
function listenClosers(popup: Popup, panel: Panel, signal: AbortSignal) {
  const doc = document;
  doc.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && panel.current >= 0) {
        panel.hide(true);
      }
    },
    { signal },
  );

  doc.addEventListener(
    "pointerdown",
    (e) => {
      if (panel.current >= 0 && isOutside(e.target as Node, popup)) {
        spendTap(e);
        panel.hide();
      }
    },
    { passive: true, signal },
  );

  addEventListener("resize", () => panel.hide(), { passive: true, signal });
  popup.positioner.addEventListener("click", (e) => {
    if ((e.target as Element).closest("a")) {
      panel.hide();
    }
  });
}

/** outside the popup and every trigger */
function isOutside(target: Node, { positioner, triggers }: Popup) {
  return !positioner.contains(target) && !triggers.some((trigger) => trigger.contains(target));
}

// activated by the pointer over a trigger: its pointerenter came before this, so open it as that
// would have (if the pointer is still there)
function openHovered(triggers: HTMLElement[], panel: Panel, hover: HoverOpening) {
  const i = triggers.findIndex((trigger) => trigger.matches(":hover"));
  if (i < 0) {
    return;
  }
  panel.soon(() => {
    if (panel.current < 0 && triggers[i].matches(":hover")) {
      hover.show(i);
    }
  });
}
