// The patches that changed a thing, the newest first, as the page of changes draws them: the newest few, and all of
// them after a press. ThingChanges loads this for the things that have a history. The styles are in
// styles/change-rows.css.
import type { FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { t as say } from "../api";
import { loadChangeWords } from "../lib/changes/change-words";
import type { Moment } from "../lib/changes/files";
import { countChanges, newestFew } from "../lib/changes/moments";
import { patchName, versionName } from "../lib/changes/names";
import { type HistoryOf, momentsWithNames } from "../lib/changes/own-names";
import { loadRiotNames } from "../lib/changes/riot-names";
import { changesUrl, folderOf } from "../lib/changes-url";
import type { Translate } from "../lib/dict";
import { ChangedParts } from "./ChangedParts";
import { Icon } from "./Icon";

/** ChangeHistory's props */
export interface ChangeHistoryProps extends HistoryOf {
  /** at least one */
  moments: Moment[];
  title?: string;
}

/** the history in the page's language, and the words that tell it */
interface Told {
  t: Translate;
  moments: Moment[];
}

/** it stands there at once and whole, when its words are here */
export const ChangeHistory: FunctionComponent<ChangeHistoryProps> = (props) => {
  const { game, version, place, moments, title = say("tools.changes") } = props;
  const [told, setTold] = useState<Told>();
  const [isAll, setAll] = useState(false);
  const cards = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ended = new AbortController();
    const { signal } = ended;
    Promise.all([
      loadChangeWords(),
      momentsWithNames({ game, version, place }, moments, signal),
      loadRiotNames(),
    ]).then(([t, named]) => {
      if (!signal.aborted) {
        setTold({ t, moments: named });
      }
    });
    return () => ended.abort();
  }, [moments]);

  /** the button goes with the press, and what comes begins after the last patch that is there */
  function openAll() {
    const last = cards.current?.querySelector<HTMLElement>("article:last-child h4 a");
    last?.focus({ preventScroll: true });
    setAll(true);
  }

  if (!told) {
    return null;
  }
  const { t } = told;
  const shown = isAll ? told.moments : newestFew(told.moments);
  const left = countChanges(told.moments) - countChanges(shown);
  const patches = moments.map(({ patch }) => patch);
  return (
    <section class="numbers-group">
      <h3>
        <a class="shelf-link" href={changesUrl(game, version, place)}>
          {title}
          <Icon name="right" class="sm" />
        </a>
      </h3>
      <div ref={cards} class="changes-cards">
        {shown.map(({ patch, parts }) => (
          <article key={patch} class="changes-card changes-entry">
            <header class="changes-entry__header">
              <h4>
                <a href={changesUrl(game, patch)}>
                  {patchName(versionName(game, patch, patches), t)}
                </a>
              </h4>
            </header>
            <ChangedParts t={t} folder={folderOf(game, patch)} parts={parts} />
          </article>
        ))}
      </div>
      {left > 0 && (
        <button type="button" class="btn changes-card__more" onClick={openAll}>
          {t("showMore", { n: left })}
        </button>
      )}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  ChangeHistory.displayName = "ChangeHistory";
}
