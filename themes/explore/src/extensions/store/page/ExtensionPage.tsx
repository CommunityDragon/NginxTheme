// One extension: what it does, how it looks, what it may do in plain words, where to find it once
// it is added, its keys and settings, and the facts of its version.
import type { ComponentChildren, FunctionComponent } from "preact";
import type { PageExt } from "../../../api";
import { ToggleSwitch } from "../../../components/ToggleSwitch";
import { sizeText } from "../../../lib/rows";
import { ExtensionIcon } from "../components/ExtensionIcon";
import { KitIcon } from "../kit/KitIcon";
import { wantToRemove } from "../state/actions";
import { added, switchExtension } from "../state/added";
import { goByClick, ownPageUrl, storePageUrl } from "../state/address";
import { entryById, hasFailed, registry } from "../state/catalogue";
import { devEntry } from "../state/dev";
import { type Entry, textIn } from "../state/entry";
import { EXTENSIONS_HOST } from "../state/hosts";
import { AddButton } from "./AddButton";
import { ExtensionSettings } from "./ExtensionSettings";
import { Failed } from "./Failed";
import { MayDo } from "./MayDo";

export interface ExtensionPageProps {
  ext: PageExt;
  id: string;
}

export const ExtensionPage: FunctionComponent<ExtensionPageProps> = ({ ext, id }) => {
  const { t } = ext;
  const own = devEntry.value?.entry.id === id ? devEntry.value : null;
  const entry = own?.entry ?? entryById(id);
  const host = own?.host ?? EXTENSIONS_HOST;
  return (
    <article class="store-page">
      <a class="store-back" href={storePageUrl()} onClick={goByClick({})}>
        <KitIcon name="right" class="sm" />
        {t("back")}
      </a>
      {entry && <About ext={ext} entry={entry} host={host} isDev={own !== null} />}
      {!entry && hasFailed.value && <Failed ext={ext} />}
      {!entry && registry.value !== null && <p class="store-empty">{t("gone")}</p>}
      {!entry && registry.value === null && !hasFailed.value && (
        <div class="store-page__wait" aria-busy="true" />
      )}
    </article>
  );
};

interface AboutProps {
  ext: PageExt;
  entry: Entry;
  host: string;
  isDev: boolean;
}

const About: FunctionComponent<AboutProps> = ({ ext, entry, host, isDev }) => {
  const { t } = ext;
  const { name, description, about, screenshots, places, commands, settings } = entry;
  const isAdded = added.value[entry.id] !== undefined;
  const commandList = Object.values(commands).filter(({ keys }) => keys?.length);

  return (
    <>
      <header class="store-page__header">
        <ExtensionIcon entry={entry} host={host} size={72} />
        <div>
          <h2>{textIn(name)}</h2>
          <p>{textIn(description)}</p>
        </div>
        <Controls ext={ext} entry={entry} isDev={isDev} />
      </header>
      {screenshots.length > 0 && (
        <div class="store-shots">
          {screenshots.map(({ src, width, height }) => (
            <img key={src} src={`${host}/${src}`} alt="" width={width} height={height} />
          ))}
        </div>
      )}
      {textIn(about) && <p class="store-page__text">{textIn(about)}</p>}
      <div class="store-page__columns">
        <div>
          <Section title={t("may.title")}>
            <MayDo t={t} permissions={entry.permissions} hosts={entry.hosts} isWhole />
          </Section>
          <Section title={t("where.title")}>
            <ul class="store-points">
              {places.map((place) => (
                <li key={place}>{t(`where.${place.replace(".", "_")}`)}</li>
              ))}
            </ul>
          </Section>
        </div>
        <div>
          {commandList.length > 0 && (
            <Section title={t("keys")}>
              <dl class="store-facts">
                {commandList.map(({ label, keys }) => (
                  <div key={keys?.join()}>
                    <dt>{textIn(label)}</dt>
                    <dd>
                      {keys?.map((key) => (
                        <kbd key={key}>{keyText(key)}</kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </Section>
          )}
          {isAdded && Object.keys(settings).length > 0 && (
            <Section title={t("settings")}>
              <ExtensionSettings entry={entry} />
            </Section>
          )}
          <Section title={t("facts.title")}>
            <Facts ext={ext} entry={entry} />
          </Section>
        </div>
      </div>
    </>
  );
};

/** add it; or once it is added its switch, its own page and the way out */
const Controls: FunctionComponent<Omit<AboutProps, "host">> = ({ ext, entry, isDev }) => {
  const { t } = ext;
  const its = added.value[entry.id];
  const hasPage = entry.places.includes("view");
  const isOn = isDev || its?.isOn === true;

  return (
    <div class="store-page__controls">
      {!isDev && <AddButton ext={ext} entry={entry} />}
      {isDev && <span class="kit-badge is-warn">{t("dev.title")}</span>}
      {hasPage && isOn && (
        <a class="btn" href={ownPageUrl(entry.id)}>
          {t("open")}
        </a>
      )}
      {its && !isDev && (
        <>
          <button type="button" class="btn" onClick={() => wantToRemove(entry)}>
            {t("remove")}
          </button>
          <ToggleSwitch
            checked={its.isOn}
            label={textIn(entry.name)}
            onToggle={() => switchExtension(entry.id, !its.isOn)}
          />
        </>
      )}
      {its?.stopped && (
        <p class="store-stopped" role="status">
          {t(`stopped.${its.stopped}`)}
        </p>
      )}
    </div>
  );
};

const Facts: FunctionComponent<{ ext: PageExt; entry: Entry }> = ({ ext, entry }) => {
  const { t, CD } = ext;
  const updated = new Date(`${entry.updated}T00:00:00Z`);
  const date = new Intl.DateTimeFormat(CD.lang, { dateStyle: "medium", timeZone: "UTC" });
  const facts = [
    [t("facts.version"), entry.version],
    [t("facts.updated"), Number.isNaN(updated.getTime()) ? "" : date.format(updated)],
    [t("facts.size"), CD.formatSize(sizeText(entry.size))],
    [t("facts.name"), entry.id],
  ].filter(([, value]) => value);
  return (
    <dl class="store-facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
};

function Section({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <section>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

/** "mod+shift+k" as people write it */
function keyText(keys: string) {
  const isMac = /Mac|iP/.test(navigator.platform);
  return keys
    .split("+")
    .map((key) => {
      if (key === "mod") {
        return isMac ? "⌘" : "Ctrl";
      }
      return key === "shift" ? "Shift" : key.toUpperCase();
    })
    .join(" ");
}

if (import.meta.env.MODE === "development") {
  ExtensionPage.displayName = "ExtensionPage";
  About.displayName = "AboutExtension";
  Controls.displayName = "ExtensionControls";
  Facts.displayName = "ExtensionFacts";
}
