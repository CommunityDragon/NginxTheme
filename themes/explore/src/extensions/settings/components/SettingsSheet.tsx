// The sheet's content: theme, language, row density, header art, the extension switches, reset.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { PageExt } from "../../../api";
import { t } from "../../../api";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import { extensionsUrl } from "../../../lib/extensions-url";
import { ExtensionSwitches } from "./ExtensionSwitches";
import { LanguageSelect } from "./LanguageSelect";
import { SegmentedControl } from "./SegmentedControl";
import { SettingsRow } from "./SettingsRow";

/** SettingsSheet's props */
export interface SettingsSheetProps {
  /** the Settings extension's ext */
  ext: PageExt;
  /** slides the sheet out */
  close: () => void;
}

/** the theme choice: "system" when none is stored */
type Theme = "system" | "light" | "dark";

/** the sheet's header and every setting, drawn afresh on each open */
export const SettingsSheet: FunctionComponent<SettingsSheetProps> = ({ ext, close }) => {
  const { CD } = ext;
  const [theme, pickTheme] = useTheme(CD);
  const [prefs, togglePref] = usePrefs(CD);

  return (
    <>
      <SheetHeader close={close} />
      <div id="sbody">
        <SettingsRow label={t("settings.theme")}>
          <SegmentedControl
            value={theme}
            label={t("settings.theme")}
            onPick={pickTheme}
            options={[
              ["system", t("theme.system")],
              ["light", t("theme.light")],
              ["dark", t("theme.dark")],
            ]}
          />
        </SettingsRow>
        {CD.edition === "global" && (
          <SettingsRow label={t("settings.language.title")} description={t("settings.reload")}>
            <LanguageSelect
              value={CD.lang}
              label={t("settings.language.title")}
              onPick={(tag) => pickLanguage(CD, tag)}
            />
          </SettingsRow>
        )}
        <SettingsRow label={t("settings.density")}>
          <SegmentedControl
            value={prefs.compact ? "compact" : "comfortable"}
            label={t("settings.density")}
            onPick={(density) => togglePref("compact", density === "compact")}
            options={[
              ["comfortable", t("settings.comfortable")],
              ["compact", t("settings.compact")],
            ]}
          />
        </SettingsRow>
        <SettingsRow label={t("settings.art")} description={t("settings.artDesc")} toggles>
          <ToggleSwitch
            checked={!prefs.noart}
            label={t("settings.art")}
            onToggle={() => togglePref("noart", !prefs.noart)}
          />
        </SettingsRow>
        {extensionsUrl() && (
          <SettingsRow
            label={t("settings.moreExtensions")}
            description={t("settings.moreExtensionsDesc")}
          >
            <a class="btn" href={extensionsUrl()}>
              {t("settings.browse")}
            </a>
          </SettingsRow>
        )}
        <ExtensionSwitches ext={ext} />
        <div class="settings-sheet__footer">
          <button type="button" class="btn" onClick={() => resetSettings(CD)}>
            {t("settings.reset")}
          </button>
        </div>
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SettingsSheet.displayName = "SettingsSheet";
}

/** the theme and its picker. Read on every open (the sheet is drawn afresh): the nav's toggle or
 *  the system may have changed it */
function useTheme(CD: CDGlobal) {
  const [theme, setTheme] = useState<Theme>(
    (CD.getStored("cd.theme") as "light" | "dark") || "system",
  );
  const pickTheme = (choice: Theme) => {
    setTheme(choice);
    CD.setStored("cd.theme", choice === "system" ? null : choice);
    const isDark =
      choice === "dark" ||
      (choice === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    setDark(isDark);
  };
  return [theme, pickTheme] as const;
}

/** dark on or off at once: no transition may run (the nav's colour fade would trail the page) */
function setDark(enabled: boolean) {
  const root = document.documentElement;
  root.classList.add("is-switching-theme");
  root.classList.toggle("dark", enabled);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => root.classList.remove("is-switching-theme")),
  );
}

/** the stored switches and their toggle, which applies a switch live */
function usePrefs(CD: CDGlobal) {
  const [prefs, setPrefs] = useState<Prefs>(() => readPrefs(CD));
  const togglePref = (name: keyof Prefs, enabled: boolean) => {
    const nextPrefs = { ...prefs, [name]: enabled || undefined };
    setPrefs(nextPrefs);
    CD.setStored("cd.prefs", JSON.stringify(nextPrefs));
    document.documentElement.classList.toggle(
      name === "compact" ? "p-compact" : "p-noart",
      enabled,
    );
    const isArtBackOn = name === "noart" && !enabled;
    if (isArtBackOn) {
      loadSkippedArt();
    }
  };
  return [prefs, togglePref] as const;
}

/** the stored switches (persisted in cd.prefs, as the boot script reads them: keep the keys); a
 *  switch that is off is left out */
type Prefs = { compact?: boolean; noart?: boolean };

/** cd.prefs, or no switches when it is missing or unreadable */
function readPrefs(CD: CDGlobal): Prefs {
  try {
    return JSON.parse(CD.getStored("cd.prefs") || "{}") || {};
  } catch {
    return {};
  }
}

/** art is set by the boot script; turning it back on needs the image it skipped */
function loadSkippedArt() {
  const heroImage = document.getElementById("heroImg") as HTMLImageElement | null;
  if (heroImage && !heroImage.getAttribute("src")) {
    location.reload();
  }
}

/** stores the language and reloads in it */
function pickLanguage(CD: CDGlobal, tag: string) {
  CD.setStored("cd.lang", tag);
  location.reload();
}

/** forgets every setting and reloads */
function resetSettings(CD: CDGlobal) {
  for (const storageKey of ["cd.theme", "cd.prefs", "cd.lang", "cd.ext"]) {
    CD.setStored(storageKey, null);
  }
  location.reload();
}

/** the title, the saved-as-you-go note and the X */
function SheetHeader({ close }: { close: () => void }) {
  return (
    <div class="settings-sheet__header">
      <div>
        <h2 id="sheetT">{t("settings.title")}</h2>
        <p>{t("settings.saved")}</p>
      </div>
      <button type="button" class="iconbtn" aria-label={t("settings.close")} onClick={close}>
        <svg class="i" aria-hidden="true">
          <use href="#i-x" />
        </svg>
      </button>
    </div>
  );
}
