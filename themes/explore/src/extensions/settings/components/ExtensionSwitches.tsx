// The extension switches; every extension but this one (required) can be turned off.
import type { FunctionComponent } from "preact";
import type { Ctx, ExtInfo } from "../../../core/ext/api";
import { t } from "../../../core/i18n";
import { SettingsRow } from "./SettingsRow";
import { ToggleSwitch } from "./ToggleSwitch";

/** ExtensionSwitches's props */
export interface ExtensionSwitchesProps {
  /** the extension host's context: its list and switches */
  ctx: Ctx;
}

/** the switches of every extension that can be turned off */
export const ExtensionSwitches: FunctionComponent<ExtensionSwitchesProps> = ({ ctx }) => {
  void ctx.extensions.version.value; // a toggle draws the list again
  const switchable = ctx.extensions
    .list()
    .filter((extension) => !extension.required)
    .sort((a, b) => a.name.localeCompare(b.name, ctx.CD.lang));
  // switched on or off for the next page (not live): the page still runs it as it loaded
  const pendingReload = switchable.some((extension) => extension.want !== extension.on);
  const gameExtensions = switchable.filter((extension) => extension.game);
  // the games' description, when they share one, shows once under their heading
  const sharedDescription = gameExtensions.every(
    (extension) => extension.description === gameExtensions[0].description,
  )
    ? gameExtensions[0]?.description
    : "";
  const row = (extension: ExtInfo, description?: string) => (
    <SettingsRow label={extension.name} description={description} toggles>
      <ToggleSwitch
        checked={extension.want}
        label={extension.name}
        onToggle={() => ctx.extensions.set(extension.id, !extension.want)}
      />
    </SettingsRow>
  );
  return (
    <section class="extension-switches" aria-labelledby="sextT">
      <h3 id="sextT">{t("settings.extensions")}</h3>
      <p class="extension-switches__description">{t("settings.extensionsDesc")}</p>
      {switchable
        .filter((extension) => !extension.game)
        .map((extension) => row(extension, extension.description))}
      {gameExtensions.length > 0 && (
        <>
          <h4>{t("games.label")}</h4>
          {sharedDescription && <p class="extension-switches__description">{sharedDescription}</p>}
          {gameExtensions.map((extension) =>
            row(extension, sharedDescription ? undefined : extension.description),
          )}
        </>
      )}
      {pendingReload && (
        <div class="extension-switches__next" role="status">
          <span>{t("settings.extNext")}</span>
          <button type="button" class="btn" onClick={() => location.reload()}>
            {t("settings.reloadNow")}
          </button>
        </div>
      )}
    </section>
  );
};
if (import.meta.env.MODE === "development") ExtensionSwitches.displayName = "ExtensionSwitches";
