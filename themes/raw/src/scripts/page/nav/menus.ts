// The nav's dropdown menus (the v5 navmenu design) for the games (#nav-games-button),
// projects (#nav-projects-button) and links (#nav-links-button) buttons. There is a single panel
// (.nav-menu positions it, .nav-menu__panel draws it): it grows out of the button on
// first open, then morphs from one menu to the next, sliding the old menu out and the new one in.
// A mouse opens the menus on hover; clicks, touch and the keyboard work as well. On a phone the
// projects button opens the full-screen sheet (phone-menu.ts) instead.
//
// initMenus() lists the steps that wire this up; each is a function below it, in the order it
// calls them. Opening and closing a menu (openMenu(), closeMenus()) come last.
//
// The animation classes (parts/nav-menus.css):
//   is-menu-first-open     on the positioner  } the first open grows out of the button
//   is-menu-button-scale   on the panel       }
//   is-menu-closing        on the panel         plays the panel closing
//   is-menu-slide-in       on a menu            holds it at its slide-in start (--slide-from)
//   is-menu-slide-out      on a menu            slides it out
import { $ } from "../../shared/dom.ts";
import { navBar } from "../../shared/page.ts";
import { phoneLayout } from "./phone-breakpoint.ts";
import { setCloseDropdowns, toggleMenuSheet } from "./phone-menu.ts";

// The buttons and their menus, in the same order, and the one panel that shows a menu at a time.
// initMenus() finds them.
let buttons: HTMLElement[] = [];
let menuPanels: HTMLElement[] = [];
let panelBox: HTMLElement;
let panel: HTMLElement;

// The open menu: its index (-1 when none is), and when hovering last opened a menu.
let openIndex = -1;
let openedAt = 0;

// The timers that open, close and hide the menus later.
let openTimer = 0;
let closeTimer = 0;
let hideTimer = 0;
/** menu -> the timer that hides it once its slide-out ends */
const slideOutTimers = new Map<HTMLElement, number>();

/** Sets up the dropdowns of the games, projects and links buttons. */
export function initMenus() {
  buttons = ["#nav-games-button", "#nav-projects-button", "#nav-links-button"].map($);
  menuPanels = ["#nav-games-menu", "#nav-projects-menu", "#nav-links-menu"].map($);
  panelBox = $(".nav-menu");
  panel = $(".nav-menu__panel");

  buttons.forEach(wireButton);
  wirePanel();
  addEventListener("keydown", closeOnEscape);
  addEventListener("pointerdown", closeOnPressOutside, { passive: true });
  closeOnNewWidth();
  setCloseDropdowns(() => closeMenus());
}

/** A button's hover, click and keys. */
function wireButton(button: HTMLElement, index: number) {
  button.addEventListener("pointerenter", (event) => openOnHover(event, index));
  button.addEventListener("pointerleave", closeSoonWhenMouseLeaves);
  button.onclick = (event) => onButtonClick(event, button, index);
  button.onkeydown = (event) => onButtonKey(event, button, index);
}

/**
 * The mouse over a button opens its menu: at once while another menu is open, otherwise after a
 * short delay, so a pointer just passing over the nav opens nothing.
 */
function openOnHover(event: PointerEvent, index: number) {
  if (event.pointerType !== "mouse" || phoneLayout.matches) {
    return;
  }

  clearTimeout(closeTimer);
  clearTimeout(openTimer);
  if (openIndex >= 0) {
    if (openIndex !== index) {
      openedAt = Date.now();
    }
    openMenu(index);
  } else {
    openTimer = setTimeout(() => {
      openedAt = Date.now();
      openMenu(index);
    }, 50);
  }
}

/** The mouse leaving a button or the panel closes the menus soon (closeSoon()). */
function closeSoonWhenMouseLeaves(event: PointerEvent) {
  if (event.pointerType === "mouse") {
    closeSoon();
  }
}

/**
 * A click toggles the menu, except that a click right after hovering opened it keeps it open.
 * On a phone the projects button opens the sheet instead; the game chip still opens its own
 * dropdown, as on explore. (event.detail is 0 for a click made with the keyboard.)
 */
function onButtonClick(event: MouseEvent, button: HTMLElement, index: number) {
  if (phoneLayout.matches && button === buttons[1]) {
    closeMenus();
    toggleMenuSheet(undefined, !event.detail);
    return;
  }

  if (phoneLayout.matches) {
    toggleMenuSheet(false);
  }
  if (openIndex === index && Date.now() - openedAt > 400) {
    closeMenus();
  } else {
    openMenu(index);
  }
}

/**
 * The keyboard on a button: Down (or Tab, while its menu is open) goes into the menu, and Left and
 * Right move between the buttons. Not on a phone's projects button, which opens the sheet.
 */
function onButtonKey(event: KeyboardEvent, button: HTMLElement, index: number) {
  const key = event.key;
  if (phoneLayout.matches && button === buttons[1]) {
    return;
  }

  if (key === "ArrowDown" || (key === "Tab" && !event.shiftKey && openIndex === index)) {
    // Into the menu, on its first link.
    event.preventDefault();
    openMenu(index);
    menuLinks()[0]?.focus();
  } else if (!phoneLayout.matches && (key === "ArrowRight" || key === "ArrowLeft")) {
    focusNextButton(event, button);
  }
}

/** To the next or previous visible button, wrapping around; an open menu follows. */
function focusNextButton(event: KeyboardEvent, button: HTMLElement) {
  const visibleButtons = buttons.filter((candidate) => candidate.offsetParent);
  const step = event.key === "ArrowRight" ? 1 : -1;
  const nextIndex =
    (visibleButtons.indexOf(button) + step + visibleButtons.length) % visibleButtons.length;
  const nextButton = visibleButtons[nextIndex];
  if (!nextButton) {
    return;
  }

  event.preventDefault();
  nextButton.focus();
  if (openIndex >= 0) {
    openMenu(buttons.indexOf(nextButton));
  }
}

/** The panel: the pointer over it keeps it open, the keyboard moves in it, a link closes it. */
function wirePanel() {
  panelBox.addEventListener("pointerenter", stopClosing);
  panelBox.addEventListener("pointerleave", closeSoonWhenMouseLeaves);
  panelBox.addEventListener("keydown", onMenuKey);
  panelBox.addEventListener("click", closeOnLinkClick);
}

/** Cancels a close that is on its way. */
function stopClosing() {
  clearTimeout(closeTimer);
  clearTimeout(hideTimer);
}

/**
 * The keyboard inside a menu: the arrows move between its links (up from the first goes back to
 * the button), and Tab leaves it at either end.
 */
function onMenuKey(event: KeyboardEvent) {
  const links = menuLinks();
  const focusedIndex = links.indexOf(document.activeElement as HTMLElement);
  const key = event.key;

  if (key === "ArrowDown" || key === "ArrowUp") {
    event.preventDefault();
    const targetIndex = focusedIndex + (key === "ArrowDown" ? 1 : -1);
    if (targetIndex < 0) {
      buttons[openIndex]?.focus();
    } else {
      links[Math.min(targetIndex, links.length - 1)]?.focus();
    }
  } else if (key === "Tab") {
    if (event.shiftKey && focusedIndex <= 0) {
      event.preventDefault();
      buttons[openIndex]?.focus();
    } else if (!event.shiftKey && focusedIndex === links.length - 1) {
      event.preventDefault();
      focusPastMenu();
    }
  }
}

/** Closes the menu and moves the focus on to whatever follows its button in the nav. */
function focusPastMenu() {
  const button = buttons[openIndex];
  const focusable = [...navBar.querySelectorAll<HTMLElement>("a[href],button,input")].filter(
    (element) => element.offsetParent && !panelBox.contains(element),
  );
  closeMenus();
  focusable[focusable.indexOf(button) + 1]?.focus();
}

/** Following a link in a menu closes the menus. */
function closeOnLinkClick(event: MouseEvent) {
  if ((event.target as Element).closest("a")) {
    closeMenus();
  }
}

/** Escape closes the open menu and puts the focus back on its button. */
function closeOnEscape(event: KeyboardEvent) {
  if (event.key === "Escape" && openIndex >= 0) {
    closeMenus(true);
  }
}

/** A press anywhere outside the menus and their buttons closes them. */
function closeOnPressOutside(event: PointerEvent) {
  const target = event.target as Node;
  if (
    openIndex >= 0 &&
    !panelBox.contains(target) &&
    !buttons.some((button) => button.contains(target))
  ) {
    closeMenus();
  }
}

/**
 * A phone's toolbars coming and going resize the window too: only a new width moves the buttons,
 * so only that closes the menus.
 */
function closeOnNewWidth() {
  let lastWidth = innerWidth;
  addEventListener(
    "resize",
    () => {
      if (innerWidth === lastWidth) {
        return;
      }
      lastWidth = innerWidth;
      closeMenus();
    },
    { passive: true },
  );
}

/** Opens menu `index`, morphing over from the open one if there is one. */
function openMenu(index: number) {
  clearTimeout(closeTimer);
  clearTimeout(hideTimer);
  if (index === openIndex) {
    return;
  }

  const menu = menuPanels[index];
  clearTimeout(slideOutTimers.get(menu));
  slideOutTimers.delete(menu);
  menu.classList.remove("is-menu-slide-out");
  menu.hidden = false;

  if (openIndex < 0 || panelBox.hidden || panel.classList.contains("is-menu-closing")) {
    growOutOfButton(menu, index);
  } else {
    slideOverFromOpenMenu(menu, index);
  }

  openIndex = index;
  buttons[index].setAttribute("aria-expanded", "true");
}

/** The first open: no slide, the panel scales in from the button. */
function growOutOfButton(menu: HTMLElement, index: number) {
  for (const other of menuPanels) {
    if (other !== menu) {
      other.hidden = true;
    }
  }
  panelBox.hidden = false;
  panelBox.classList.add("is-menu-first-open");
  panel.classList.remove("is-menu-closing");
  panel.classList.add("is-menu-button-scale");
  menu.classList.remove("is-menu-slide-in");
  positionPanel(index);

  void panel.offsetWidth; // force a layout, so the start state applies before the transition
  panelBox.classList.remove("is-menu-first-open");
  panel.classList.remove("is-menu-button-scale");
}

/**
 * Switching menus: the new one slides in from the side of its button, the old one (still
 * openIndex) out the other way.
 */
function slideOverFromOpenMenu(menu: HTMLElement, index: number) {
  const previousMenu = menuPanels[openIndex];
  const movingRight = index > openIndex;
  menu.style.setProperty("--slide-from", movingRight ? "50%" : "-50%");
  previousMenu.style.setProperty("--slide-from", movingRight ? "-50%" : "50%");
  menu.classList.add("is-menu-slide-in");

  // Force a layout, so the slide starts from the is-menu-slide-in position.
  void panel.offsetWidth;
  positionPanel(index);
  menu.classList.remove("is-menu-slide-in");
  previousMenu.classList.add("is-menu-slide-out");
  slideOutTimers.set(
    previousMenu,
    setTimeout(() => {
      slideOutTimers.delete(previousMenu);
      previousMenu.classList.remove("is-menu-slide-out");
      if (menuPanels[openIndex] !== previousMenu) {
        previousMenu.hidden = true;
      }
    }, 350),
  );
  buttons[openIndex].setAttribute("aria-expanded", "false");
}

/** Moves the panel under button `index` and sizes it to that button's menu. */
function positionPanel(index: number) {
  const buttonRect = buttons[index].getBoundingClientRect();
  const menu = menuPanels[index];

  // Below the button, kept 8px inside the window.
  const left = Math.max(8, Math.min(buttonRect.left, innerWidth - menu.offsetWidth - 8));
  panelBox.style.top = `${buttonRect.bottom + 8}px`;
  panelBox.style.left = `${left}px`;
  panel.style.width = `${menu.offsetWidth}px`;
  panel.style.height = `${menu.offsetHeight}px`;

  // Grow out of the middle of the button.
  panel.style.transformOrigin = `${buttonRect.left + buttonRect.width / 2 - left}px 0`;
}

/** Closes the open menu, if any; `refocus` moves the focus back to its button. */
function closeMenus(refocus?: boolean) {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  if (openIndex < 0) {
    return;
  }

  buttons[openIndex].setAttribute("aria-expanded", "false");
  if (refocus) {
    buttons[openIndex].focus();
  }
  openIndex = -1;
  panel.classList.add("is-menu-closing");
  hideTimer = setTimeout(() => {
    panelBox.hidden = true;
    panel.classList.remove("is-menu-closing");
    for (const menu of menuPanels) {
      menu.hidden = true;
    }
  }, 150);
}

/** Closes the menus after a short delay, which moving the pointer back in cancels. */
function closeSoon() {
  clearTimeout(openTimer);
  clearTimeout(closeTimer);
  closeTimer = setTimeout(closeMenus, 50);
}

/** The links in the open menu. */
function menuLinks() {
  if (openIndex < 0) {
    return [];
  }
  return [...menuPanels[openIndex].querySelectorAll<HTMLElement>("a[href]")];
}
