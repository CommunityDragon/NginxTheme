// The nav's dropdown menus (the v5 navmenu design) for the games (#nav-games-button),
// projects (#nav-projects-button) and links (#nav-links-button) buttons. There is a single panel
// (.nav-menu positions it, .nav-menu__panel draws it): it grows out of the button on
// first open, then morphs from one menu to the next, sliding the old menu out and the new one in.
// A mouse opens the menus on hover; clicks, touch and the keyboard work as well. On a phone the
// projects button opens the full-screen sheet (phone-menu.ts) instead.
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

/** Sets up the dropdowns of the games, projects and links buttons. */
export function initMenus() {
  const buttons = ["#nav-games-button", "#nav-projects-button", "#nav-links-button"].map($);
  const menuPanels = ["#nav-games-menu", "#nav-projects-menu", "#nav-links-menu"].map($);
  const panelBox = $(".nav-menu");
  const panel = $(".nav-menu__panel");
  /** menu -> the timer that hides it once its slide-out ends */
  const slideOutTimers = new Map<HTMLElement, number>();
  let openIndex = -1; // the index of the open menu, -1 when none is
  let openedAt = 0; // when hovering last opened a menu
  let openTimer = 0;
  let closeTimer = 0;
  let hideTimer = 0;

  /** Moves the panel under button `index` and sizes it to that button's menu. */
  const positionPanel = (index: number) => {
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
  };

  /** Opens menu `index`, morphing over from the open one if there is one. */
  const openMenu = (index: number) => {
    clearTimeout(closeTimer);
    clearTimeout(hideTimer);
    if (index === openIndex) return;
    const menu = menuPanels[index];
    clearTimeout(slideOutTimers.get(menu));
    slideOutTimers.delete(menu);
    menu.classList.remove("is-menu-slide-out");
    menu.hidden = false;
    if (openIndex < 0 || panelBox.hidden || panel.classList.contains("is-menu-closing")) {
      // First open: no slide, the panel scales in from the button.
      for (const other of menuPanels) if (other !== menu) other.hidden = true;
      panelBox.hidden = false;
      panelBox.classList.add("is-menu-first-open");
      panel.classList.remove("is-menu-closing");
      panel.classList.add("is-menu-button-scale");
      menu.classList.remove("is-menu-slide-in");
      positionPanel(index);
      void panel.offsetWidth; // force a layout, so the start state applies before the transition
      panelBox.classList.remove("is-menu-first-open");
      panel.classList.remove("is-menu-button-scale");
    } else {
      // Switching menus: the new one slides in from the side of its button, the old one out the
      // other way.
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
          if (menuPanels[openIndex] !== previousMenu) previousMenu.hidden = true;
        }, 350),
      );
      buttons[openIndex].setAttribute("aria-expanded", "false");
    }
    openIndex = index;
    buttons[index].setAttribute("aria-expanded", "true");
  };

  /** Closes the open menu, if any; `refocus` moves the focus back to its button. */
  const closeMenus = (refocus?: boolean) => {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    if (openIndex < 0) return;
    buttons[openIndex].setAttribute("aria-expanded", "false");
    if (refocus) buttons[openIndex].focus();
    openIndex = -1;
    panel.classList.add("is-menu-closing");
    hideTimer = setTimeout(() => {
      panelBox.hidden = true;
      panel.classList.remove("is-menu-closing");
      for (const menu of menuPanels) menu.hidden = true;
    }, 150);
  };

  /** Closes the menus after a short delay, which moving the pointer back in cancels. */
  const closeSoon = () => {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    closeTimer = setTimeout(closeMenus, 50);
  };

  /** The links in the open menu. */
  const menuLinks = () =>
    openIndex < 0 ? [] : [...menuPanels[openIndex].querySelectorAll<HTMLElement>("a[href]")];

  buttons.forEach((button, index) => {
    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" || phoneLayout.matches) return;
      clearTimeout(closeTimer);
      clearTimeout(openTimer);
      if (openIndex >= 0) {
        if (openIndex !== index) openedAt = Date.now();
        openMenu(index);
      }
      // A short delay, so a pointer just passing over the nav opens nothing.
      else
        openTimer = setTimeout(() => {
          openedAt = Date.now();
          openMenu(index);
        }, 50);
    });
    button.addEventListener(
      "pointerleave",
      (event) => event.pointerType === "mouse" && closeSoon(),
    );

    // A click toggles the menu, except that a click right after hovering opened it keeps it open.
    // On a phone the projects button opens the sheet instead; the game chip still opens its own
    // dropdown, as on explore. (event.detail is 0 for a click made with the keyboard.)
    button.onclick = (event) => {
      if (phoneLayout.matches && button === buttons[1])
        return (closeMenus(), toggleMenuSheet(undefined, !event.detail));
      if (phoneLayout.matches) toggleMenuSheet(false);
      openIndex === index && Date.now() - openedAt > 400 ? closeMenus() : openMenu(index);
    };

    button.onkeydown = (event) => {
      const key = event.key;
      if (phoneLayout.matches && button === buttons[1]) return;
      if (key === "ArrowDown" || (key === "Tab" && !event.shiftKey && openIndex === index)) {
        // Into the menu, on its first link.
        event.preventDefault();
        openMenu(index);
        menuLinks()[0]?.focus();
      } else if (!phoneLayout.matches && (key === "ArrowRight" || key === "ArrowLeft")) {
        // To the next or previous visible button, wrapping around; an open menu follows.
        const visibleButtons = buttons.filter((candidate) => candidate.offsetParent);
        const nextButton =
          visibleButtons[
            (visibleButtons.indexOf(button) +
              (key === "ArrowRight" ? 1 : -1) +
              visibleButtons.length) %
              visibleButtons.length
          ];
        if (!nextButton) return;
        event.preventDefault();
        nextButton.focus();
        if (openIndex >= 0) openMenu(buttons.indexOf(nextButton));
      }
    };
  });

  panelBox.addEventListener("pointerenter", () => {
    clearTimeout(closeTimer);
    clearTimeout(hideTimer);
  });
  panelBox.addEventListener(
    "pointerleave",
    (event) => event.pointerType === "mouse" && closeSoon(),
  );

  // The keyboard inside a menu: the arrows move between its links (up from the first goes back to
  // the button), and Tab leaves it at either end.
  panelBox.addEventListener("keydown", (event) => {
    const links = menuLinks();
    const focusedIndex = links.indexOf(document.activeElement as HTMLElement);
    const key = event.key;
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      const targetIndex = focusedIndex + (key === "ArrowDown" ? 1 : -1);
      targetIndex < 0
        ? buttons[openIndex]?.focus()
        : links[Math.min(targetIndex, links.length - 1)]?.focus();
    } else if (key === "Tab") {
      if (event.shiftKey && focusedIndex <= 0) {
        event.preventDefault();
        buttons[openIndex]?.focus();
      } else if (!event.shiftKey && focusedIndex === links.length - 1) {
        // On to whatever follows the button in the nav.
        event.preventDefault();
        const button = buttons[openIndex];
        const focusable = [...navBar.querySelectorAll<HTMLElement>("a[href],button,input")].filter(
          (element) => element.offsetParent && !panelBox.contains(element),
        );
        closeMenus();
        focusable[focusable.indexOf(button) + 1]?.focus();
      }
    }
  });
  panelBox.addEventListener(
    "click",
    (event) => (event.target as Element).closest("a") && closeMenus(),
  );
  addEventListener(
    "keydown",
    (event) => event.key === "Escape" && openIndex >= 0 && closeMenus(true),
  );
  // A press anywhere outside the menus and their buttons closes them.
  addEventListener(
    "pointerdown",
    (event) =>
      openIndex >= 0 &&
      !panelBox.contains(event.target as Node) &&
      !buttons.some((button) => button.contains(event.target as Node)) &&
      closeMenus(),
    { passive: true },
  );
  // A phone's toolbars coming and going resize the window too: only a new width moves the
  // buttons, so only that closes the menus.
  let lastWidth = innerWidth;
  addEventListener(
    "resize",
    () => innerWidth !== lastWidth && ((lastWidth = innerWidth), closeMenus()),
    { passive: true },
  );
  setCloseDropdowns(() => closeMenus());
}
