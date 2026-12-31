// Everything patches did to one champion, or to another thing, the newest first.
import type { FunctionComponent } from "preact";
import { ChangedParts } from "../../../components/ChangedParts";
import { ThingHeader } from "../../../components/ThingHeader";
import { nameLang, patchName } from "../../../lib/changes/names";
import { lookOf } from "../../../lib/changes/signs";
import { folderOf } from "../../../lib/changes-url";
import type { Translate } from "../../../lib/dict";
import { championNumbersUrl, hasNumbers, thingNumbersUrl } from "../../../lib/numbers-url";
import { smallPicture } from "../../../lib/small-picture";
import { pageAt } from "../state/address";
import type { Changes } from "../state/changes";
import { entryName, modeOfItem } from "../state/names";
import { pageOf, pictureOf, titleOf } from "../state/other-games";
import { Notice } from "./Notice";

/** History's props */
export interface HistoryProps {
  t: Translate;
  changes: Changes;
}

/** the name and a card per patch */
export const History: FunctionComponent<HistoryProps> = ({ t, changes }) => {
  const moments = changes.history.value;
  return (
    <>
      {changes.picks.value.champion ? (
        <ChampionHeader t={t} changes={changes} />
      ) : (
        <OtherHeader t={t} changes={changes} />
      )}
      {moments ? (
        <div class="changes-cards">
          {moments.map(({ patch, parts }) => (
            <article key={patch} class="changes-card changes-entry">
              <header class="changes-entry__header">
                <h3>{patchName(changes.nameOfVersion(patch), t)}</h3>
                <a class="text-link" href={pageAt(changes.game, patch)}>
                  {t("wholePatch")}
                </a>
              </header>
              <ChangedParts t={t} folder={folderOf(changes.game, patch)} parts={parts} />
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

/** a champion of League or TFT: the title opens the list of all of them */
function ChampionHeader({ t, changes }: HistoryProps) {
  const { list, lang } = changes.champions.value;
  const { champion: key } = changes.picks.value;
  const champion = list.find((one) => one.key === key);
  // a champion of another mode or one who is gone has none
  const numbers =
    changes.game === "tft" ? champion?.page : champion && championNumbersUrl(changes.game, key);
  const moments = changes.history.value;

  return (
    <ThingHeader
      icon={champion?.icon}
      label={t("champions")}
      name={champion?.name ?? (list.length > 0 ? key : "")}
      lang={lang}
      picked={key}
      rows={list}
      onPick={(picked) => changes.pick({ champion: picked })}
      subtitle={moments && t("changedIn", { n: moments.length })}
    >
      {numbers && (
        <a class="btn" href={numbers}>
          {t("numbers")}
        </a>
      )}
      <ToPatch t={t} changes={changes} />
    </ThingHeader>
  );
}

/** an item, a rune, an agent, a card … */
function OtherHeader({ t, changes }: HistoryProps) {
  const [kind, key] = changes.picks.value.thing.split("/");
  const { folder = "", entry } = changes.subject.value ?? {};
  const picture = entry && pictureOf(folder, entry);
  const page = entry && pageOf(folder, kind, entry.key, changes.game);
  const numbers = entry && numbersOf(changes.game, kind, key);
  const moments = changes.history.value;
  const title = titleOf(t, "changed", changes.game, kind);

  return (
    <ThingHeader
      icon={picture && smallPicture(picture, 80)}
      look={lookOf(kind, entry?.picture)}
      label={title}
      name={moments && entryName(entry ?? { name: {}, key })}
      lang={nameLang(entry?.name)}
      picked={key}
      onPick={() => {}}
      subtitle={moments && `${title} · ${t("changedIn", { n: moments.length })}`}
    >
      {page && (
        <a class="btn" href={page}>
          {t(changes.game === "tft" ? "numbers" : "overview")}
        </a>
      )}
      {numbers && (
        <a class="btn" href={numbers}>
          {t("numbers")}
        </a>
      )}
      <ToPatch t={t} changes={changes} />
    </ThingHeader>
  );
}

/** the page with the numbers of an item or a rune of League; the copies for other modes have none */
function numbersOf(game: string, kind: string, id: string) {
  if (game !== "lol" || !hasNumbers("lol/latest")) {
    return undefined;
  }
  if (kind === "items" && !modeOfItem(Number(id))) {
    return thingNumbersUrl("item", id);
  }
  return kind === "runes" ? thingNumbersUrl("rune", id) : undefined;
}

/** back to what the patch changed */
function ToPatch({ t, changes }: HistoryProps) {
  return (
    <a
      class="btn"
      href={changes.addressHere({})}
      onClick={(e) => {
        e.preventDefault();
        changes.pick({});
      }}
    >
      {t("toPatch")}
    </a>
  );
}
