// The sheet's content: theme, language, row density, header art, the extension switches, reset.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Ctx } from "../../../core/ext/api";
import { t } from "../../../core/i18n";
import { type Prefs, readPrefs } from "../state/prefs";
import { setDark } from "../state/theme";
import { ExtensionSwitches } from "./ExtensionSwitches";
import { LanguageSelect } from "./LanguageSelect";
import { SegmentedControl } from "./SegmentedControl";
import { SettingsRow } from "./SettingsRow";
import { ToggleSwitch } from "./ToggleSwitch";

/** SettingsSheet's props */
export interface SettingsSheetProps {
  /** the extension host's context */
  ctx: Ctx;
  /** slides the sheet out */
  close: () => void;
}

/** the sheet's header and every setting, drawn afresh on each open */
export const SettingsSheet: FunctionComponent<SettingsSheetProps> = ({ ctx, close }) => {
  const { CD } = ctx;
  const root = document.documentElement;
  // read on every open (the sheet is drawn afresh): the nav's toggle or the system may have changed
  // it
  const [theme, setTheme] = useState<"system" | "light" | "dark">(
    (CD.getStored("cd.theme") as "light" | "dark") || "system",
  );
  const [prefs, setPrefs] = useState<Prefs>(() => readPrefs(CD));
  const pickTheme = (choice: typeof theme) => {
    setTheme(choice);
    CD.setStored("cd.theme", choice === "system" ? null : choice);
    setDark(
      choice === "dark" ||
        (choice === "system" && matchMedia("(prefers-color-scheme: dark)").matches),
    );
  };
  const togglePref = (name: keyof Prefs, enabled: boolean) => {
    const nextPrefs = { ...prefs, [name]: enabled || undefined };
    setPrefs(nextPrefs);
    CD.setStored("cd.prefs", JSON.stringify(nextPrefs));
    root.classList.toggle(name === "compact" ? "p-compact" : "p-noart", enabled);
    // art is set by the boot script; turning it back on needs the image it skipped
    if (name === "noart" && !enabled) {
      const heroImage = document.getElementById("heroImg") as HTMLImageElement | null;
      if (heroImage && !heroImage.getAttribute("src")) location.reload();
    }
  };
  const pickLanguage = (tag: string) => {
    CD.setStored("cd.lang", tag);
    location.reload();
  };
  const reset = () => {
    for (const storageKey of ["cd.theme", "cd.prefs", "cd.lang", "cd.ext"])
      CD.setStored(storageKey, null);
    location.reload();
  };
  return (
    <>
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
        <SettingsRow label={t("settings.language.title")} description={t("settings.reload")}>
          <LanguageSelect
            value={CD.lang}
            label={t("settings.language.title")}
            onPick={pickLanguage}
          />
        </SettingsRow>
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
        <ExtensionSwitches ctx={ctx} />
        <div class="settings-sheet__footer">
          <button type="button" class="btn" onClick={reset}>
            {t("settings.reset")}
          </button>
        </div>
      </div>
    </>
  );
};
if (import.meta.env.MODE === "development") SettingsSheet.displayName = "SettingsSheet";
