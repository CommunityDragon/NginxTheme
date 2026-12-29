// Everything patches did to one champion, the newest first.
import type { FunctionComponent } from "preact";
import { TitleSelect } from "../../../components/TitleSelect";
import type { Translate } from "../../../lib/dict";
import { championNumbersUrl } from "../../../lib/numbers-url";
import { addressOf } from "../state/address";
import type { Changes } from "../state/changes";
import { patchName } from "../state/names";
import { PartList } from "./EntryCard";
import { Notice } from "./Notice";

/** History's props */
export interface HistoryProps {
  t: Translate;
  changes: Changes;
}

/** the champion's name and a card per patch */
export const History: FunctionComponent<HistoryProps> = ({ t, changes }) => {
  const { list, lang } = changes.champions.value;
  const { champion: key } = changes.picks.value;
  const champion = list.find((one) => one.key === key);
  const moments = changes.history.value;

  return (
    <>
      <div class="view-header changes-header">
        {/* a champion who is gone, or of another mode, has no portrait in the list */}
        <span class="view-header__portrait">{champion && <img src={champion.icon} alt="" />}</span>
        <div class="view-header__names">
          <TitleSelect
            label={t("champions")}
            title={champion?.name ?? (list.length > 0 ? key : "")}
            lang={lang}
            picked={key}
            onPick={(value) => changes.pick({ champion: value })}
          >
            {list.map((one) => (
              <option key={one.key} value={one.key}>
                {one.name}
              </option>
            ))}
          </TitleSelect>
          <p>{moments && t("changedIn", { n: moments.length })}</p>
        </div>
        <div class="view-header__tools">
          {/* a champion of another mode or one who is gone has none */}
          {champion && (
            <a class="btn" href={championNumbersUrl(changes.game, key)}>
              {t("numbers")}
            </a>
          )}
          <a
            class="btn"
            href={addressOf({})}
            onClick={(e) => {
              e.preventDefault();
              changes.pick({});
            }}
          >
            {t("toPatch")}
          </a>
        </div>
      </div>
      {moments ? (
        <div class="changes-cards">
          {moments.map(({ patch, parts }) => (
            <article key={patch} class="changes-card changes-entry">
              <header class="changes-entry__header">
                <h3>{patchName(patch, t)}</h3>
                <a class="text-link" href={`/${changes.game}/${patch}/${addressOf({})}`}>
                  {t("wholePatch")}
                </a>
              </header>
              <PartList t={t} folder={`${changes.game}/${patch}`} parts={parts} />
            </article>
          ))}
        </div>
      ) : (
        <Notice t={t} changes={changes} />
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  History.displayName = "History";
}
