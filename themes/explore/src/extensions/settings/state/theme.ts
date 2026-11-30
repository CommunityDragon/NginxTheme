// The theme switch's effect on the page, without the colour transitions.

/** dark on or off at once: no transition may run (the nav's colour fade would trail the page) */
export const setDark = (enabled: boolean) => {
  const root = document.documentElement;
  root.classList.add("is-switching-theme");
  root.classList.toggle("dark", enabled);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => root.classList.remove("is-switching-theme")),
  );
};
