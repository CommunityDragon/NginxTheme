// Developer mode: the address of the extension someone is writing, how it is doing, and what it and
// the page say about it. What it draws is on the folder pages, like any other extension's.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { PageExt } from "../../../api";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import { sessions } from "../sandbox/running";
import { devAddress, setDevAddress } from "../state/added";
import { goByClick, storePageUrl } from "../state/address";
import { devEntry, devProblem, localAddress } from "../state/dev";
import { textIn } from "../state/entry";

export interface DevModeProps {
  ext: PageExt;
}

const FIRST_ADDRESS = "http://localhost:4100";

export const DevMode: FunctionComponent<DevModeProps> = ({ ext }) => {
  const { t } = ext;
  const [typed, setTyped] = useState(devAddress.value || FIRST_ADDRESS);
  const isOn = devAddress.value !== "";
  const isLocal = localAddress(typed) !== "";
  const session = sessions.value.find(({ isDev }) => isDev);
  const entry = devEntry.value?.entry;

  return (
    <section class="store-dev kit">
      <p class="kit-text is-muted">{t("dev.text")}</p>
      <div class="kit-toggle">
        <span>{t("dev.title")}</span>
        <ToggleSwitch
          checked={isOn}
          label={t("dev.title")}
          onToggle={() => setDevAddress(isOn ? "" : localAddress(typed) || FIRST_ADDRESS)}
        />
      </div>
      <form
        class="store-dev__address"
        onSubmit={(event) => {
          event.preventDefault();
          if (isLocal) {
            setDevAddress(localAddress(typed));
          }
        }}
      >
        <label class="kit-field">
          <span>{t("dev.address")}</span>
          <input
            type="text"
            autocapitalize="off"
            autocorrect="off"
            inputMode="url"
            spellcheck={false}
            value={typed}
            onInput={(event) => setTyped(event.currentTarget.value)}
          />
        </label>
        <button type="submit" class="btn" disabled={!isLocal}>
          {t("dev.load")}
        </button>
      </form>
      <p class={isLocal ? "kit-text is-small is-muted" : "kit-text is-small is-bad"} role="status">
        {statusText()}
      </p>
      <h3>{t("dev.log")}</h3>
      <ol class="store-dev__log">
        {(session?.log.value ?? []).map(({ level, text }, index) => (
          <li key={index} class={`is-${level}`}>
            {text}
          </li>
        ))}
      </ol>
      {entry && (
        <a class="btn" href={storePageUrl({ id: entry.id })} onClick={goByClick({ id: entry.id })}>
          {textIn(entry.name)}
        </a>
      )}
    </section>
  );

  function statusText() {
    if (!isLocal) {
      return t("dev.onlyLocal");
    }
    if (!isOn) {
      return t("dev.off");
    }
    if (devProblem.value === "server") {
      return t("dev.noServer", { address: devAddress.value });
    }
    if (session?.state.value === "stopped" && session.stopReason.value) {
      return t(`stopped.${session.stopReason.value}`);
    }
    return session?.state.value === "running" ? t("dev.running") : t("dev.starting");
  }
};

if (import.meta.env.MODE === "development") {
  DevMode.displayName = "DevMode";
}
