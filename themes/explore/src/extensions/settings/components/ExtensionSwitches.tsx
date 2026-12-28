// The extension switches; every extension but this one (required) can be turned off.
import type { FunctionComponent } from "preact";
import type { ExtInfo, PageExt } from "../../../api";
import { t } from "../../../api";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import { SettingsRow } from "./SettingsRow";

/** ExtensionSwitches's props */
export interface ExtensionSwitchesProps {
  /** the Settings extension's ext: the extension list and switches */
  ext: Pick<PageExt, "CD" | "extensions">;
}

/** the switches of every extension that can be turned off */
export const ExtensionSwitches: FunctionComponent<ExtensionSwitchesProps> = ({ ext }) => {
  void ext.extensions.version.value; // a toggle draws the list again
  const switchable = ext.extensions
    .list()
    .filter((extension) => !extension.required)
    .sort((a, b) => a.name.localeCompare(b.name, ext.CD.lang));
  // a switch turned on waits for the next page (turning one off applies at once)
  const pendingReload = switchable.some((extension) => extension.want !== extension.on);
  const gameExtensions = switchable.filter((extension) => extension.game);
  const sharedDescription = sharedDescriptionOf(gameExtensions);

  return (
    <section class="extension-switches" aria-labelledby="sextT">
      <h3 id="sextT">{t("settings.extensions")}</h3>
      <p class="extension-switches__description">{t("settings.extensionsDesc")}</p>
      {switchable
        .filter((extension) => !extension.game)
        .map((extension) => switchRow(ext, extension, extension.description))}
      {gameExtensions.length > 0 && (
        <>
          <h4>{t("games.label")}</h4>
          {sharedDescription && <p class="extension-switches__description">{sharedDescription}</p>}
          {gameExtensions.map((extension) =>
            switchRow(ext, extension, sharedDescription ? undefined : extension.description),
          )}
        </>
      )}
      {pendingReload && <ReloadNote />}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  ExtensionSwitches.displayName = "ExtensionSwitches";
}

/** the games' description, when they share one, shows once under their heading ("" when not) */
function sharedDescriptionOf(gameExtensions: ExtInfo[]) {
  const isShared = gameExtensions.every(
    (extension) => extension.description === gameExtensions[0].description,
  );
  return isShared ? gameExtensions[0]?.description : "";
}

/** an extension's row with its switch */
function switchRow(ext: Pick<PageExt, "extensions">, extension: ExtInfo, description?: string) {
  return (
    <SettingsRow label={extension.name} description={description} toggles>
      <ToggleSwitch
        checked={extension.want}
        label={extension.name}
        onToggle={() => ext.extensions.set(extension.id, !extension.want)}
      />
    </SettingsRow>
  );
}

/** a switch changed waits for the next page: a button loads it now */
function ReloadNote() {
  return (
    <div class="extension-switches__next" role="status">
      <span>{t("settings.extNext")}</span>
      <button type="button" class="btn" onClick={() => location.reload()}>
        {t("settings.reloadNow")}
      </button>
    </div>
  );
}
