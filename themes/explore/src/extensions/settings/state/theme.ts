/** dark on or off at once: no transition may run (the nav's colour fade would trail the page) */
export const dark = (on: boolean) => {
  const h = document.documentElement;
  h.classList.add("notr");
  h.classList.toggle("dark", on);
  requestAnimationFrame(() => requestAnimationFrame(() => h.classList.remove("notr")));
};
