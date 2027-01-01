// Dark or light, for who switches the page over: the bar's button (core/theme) and the settings.

/** no transition runs across the switch (.is-switching-theme): the nav's colour fade would trail the page */
export function showTheme(isDark: boolean) {
  const { classList } = document.documentElement;
  classList.add("is-switching-theme");
  classList.toggle("dark", isDark);
  // the declared scheme follows the page (boot.ts sets it before the first paint; core/seo.ts keeps
  // theme-color in step with html.dark)
  const scheme = document.querySelector<HTMLMetaElement>("meta[name=color-scheme]");
  if (scheme) {
    scheme.content = isDark ? "dark" : "light";
  }
  requestAnimationFrame(() => requestAnimationFrame(() => classList.remove("is-switching-theme")));
}
