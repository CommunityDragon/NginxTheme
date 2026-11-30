// The sheet's content: theme, language, row density, header art, the extension switches, reset.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Ctx } from "../../../../core/ext/api";
import { t } from "../../../../core/i18n";
import { type Prefs, readPrefs } from "../../state/prefs";
import { dark } from "../../state/theme";
import { ExtensionSwitches } from "../extension-switches";
import { LanguageSelect } from "../language-select";
import { SegmentedControl } from "../segmented-control";
import { SettingsRow } from "../settings-row";
import { ToggleSwitch } from "../toggle-switch";

export interface Props {
  /** the extension host's context */
  ctx: Ctx;
  /** slides the sheet out */
  close: () => void;
}

export const SettingsSheet: FunctionComponent<Props> = ({ ctx, close }) => {
  const { CD } = ctx;
  const h = document.documentElement;
  // read on every open (the sheet is drawn afresh): the nav's toggle or the system may have changed it
  const [theme, setTheme] = useState<"system" | "light" | "dark">(
    (CD.getStored("cd.theme") as "light" | "dark") || "system",
  );
  const [prefs, setPrefs] = useState<Prefs>(() => readPrefs(CD));
  const pick = (v: typeof theme) => {
    setTheme(v);
    CD.setStored("cd.theme", v === "system" ? null : v);
    dark(v === "dark" || (v === "system" && matchMedia("(prefers-color-scheme: dark)").matches));
  };
  const pref = (k: keyof Prefs, on: boolean) => {
    const p = { ...prefs, [k]: on || undefined };
    setPrefs(p);
    CD.setStored("cd.prefs", JSON.stringify(p));
    h.classList.toggle(k === "compact" ? "p-compact" : "p-noart", on);
    // art is set by the boot script; turning it back on needs the image it skipped
    if (k === "noart" && !on) {
      const img = document.getElementById("heroImg") as HTMLImageElement | null;
      if (img && !img.getAttribute("src")) location.reload();
    }
  };
  const lang = (l: string) => {
    CD.setStored("cd.lang", l);
    location.reload();
  };
  const reset = () => {
    for (const k of ["cd.theme", "cd.prefs", "cd.lang", "cd.ext"]) CD.setStored(k, null);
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
            onPick={pick}
            options={[
              ["system", t("theme.system")],
              ["light", t("theme.light")],
              ["dark", t("theme.dark")],
            ]}
          />
        </SettingsRow>
        <SettingsRow label={t("settings.language.title")} description={t("settings.reload")}>
          <LanguageSelect value={CD.lang} label={t("settings.language.title")} onPick={lang} />
        </SettingsRow>
        <SettingsRow label={t("settings.density")}>
          <SegmentedControl
            value={prefs.compact ? "compact" : "comfortable"}
            label={t("settings.density")}
            onPick={(v) => pref("compact", v === "compact")}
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
            onToggle={() => pref("noart", !prefs.noart)}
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
