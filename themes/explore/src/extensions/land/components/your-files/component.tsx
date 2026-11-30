// A root's "yours": the visitor's own pins (the details panel's Pin, cd.pins) and recently opened
// folders (cd.recent)
import type { FunctionComponent } from "preact";
import { useEffect, useState } from "preact/hooks";
import { t } from "../../../../core/i18n";
import { stored } from "../../state/own-files";
import { d } from "../../state/util";
import { OwnFile } from "../own-file";
import { SectionTabs } from "../section-tabs";

export interface Props {
  CD: CDGlobal;
}

export const YourFiles: FunctionComponent<Props> = ({ CD }) => {
  const [, bump] = useState(0);
  const [tab, setTab] = useState(-1);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    const s = (e: StorageEvent) => (e.key === "cd.pins" || e.key === "cd.recent") && f();
    d.addEventListener("cd:pins", f);
    addEventListener("storage", s);
    return () => {
      d.removeEventListener("cd:pins", f);
      removeEventListener("storage", s);
    };
  }, []);
  const pins = stored(CD, "cd.pins");
  // this game's folders first, then the rest, newest first within each
  const top = (p: string) => p.split("/")[1] === CD.game;
  const rest = stored(CD, "cd.recent").filter((p) => p !== location.pathname);
  const rec = [...rest.filter(top), ...rest.filter((p) => !top(p))].slice(0, 5);
  // until the visitor picks a tab: pins when there are any, otherwise what they opened
  const on = tab < 0 ? (pins.length || !rec.length ? 0 : 1) : tab;
  const l = on ? rec : pins;
  return (
    <section class="homegrid__section mine">
      <h2>{t("land.yours")}</h2>
      <SectionTabs
        label={t("land.yours")}
        tabs={[
          [t("pins.title"), pins.length],
          [t("land.opened"), rec.length],
        ]}
        selected={on}
        onSelect={setTab}
      />
      {l.length ? (
        <div class="owns" role="tabpanel">
          {l.map((p) => (
            <OwnFile path={p} game={CD.game} key={p} />
          ))}
        </div>
      ) : (
        <p class="none" role="tabpanel">
          {t(on ? "land.recentNone" : "land.pinsNone")}
        </p>
      )}
    </section>
  );
};

if (import.meta.env.MODE === "development") YourFiles.displayName = "YourFiles";
