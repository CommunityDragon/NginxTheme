// The extension switches; every extension but this one (required) can be turned off.
import type { FunctionComponent } from "preact";
import type { Ctx, ExtInfo } from "../../../../core/ext/api";
import { t } from "../../../../core/i18n";
import { SettingsRow } from "../settings-row";
import { ToggleSwitch } from "../toggle-switch";

export interface Props {
  /** the extension host's context: its list and switches */
  ctx: Ctx;
}

export const ExtensionSwitches: FunctionComponent<Props> = ({ ctx }) => {
  void ctx.extensions.version.value; // a toggle draws the list again
  const l = ctx.extensions
    .list()
    .filter((x) => !x.required)
    .sort((a, b) => a.name.localeCompare(b.name, ctx.CD.lang));
  // switched on or off for the next page (not live): the page still runs it as it loaded
  const next = l.some((x) => x.want !== x.on);
  const gs = l.filter((x) => x.game);
  // the games' description, when they share one, shows once under their heading
  const gd = gs.every((x) => x.description === gs[0].description) ? gs[0]?.description : "";
  const row = (x: ExtInfo, d?: string) => (
    <SettingsRow label={x.name} description={d} toggles>
      <ToggleSwitch
        checked={x.want}
        label={x.name}
        onToggle={() => ctx.extensions.set(x.id, !x.want)}
      />
    </SettingsRow>
  );
  return (
    <section class="extension-switches" aria-labelledby="sextT">
      <h3 id="sextT">{t("settings.extensions")}</h3>
      <p class="extension-switches__description">{t("settings.extensionsDesc")}</p>
      {l.filter((x) => !x.game).map((x) => row(x, x.description))}
      {gs.length > 0 && (
        <>
          <h4>{t("games.label")}</h4>
          {gd && <p class="extension-switches__description">{gd}</p>}
          {gs.map((x) => row(x, gd ? undefined : x.description))}
        </>
      )}
      {next && (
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
