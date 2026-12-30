// A legend, an arena, a boom, a portal, an emote or an icon: its picture in full, its levels, what the game says
// about it, its files, and what else is of the same species or in the same group.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { FileTile, fileNameOf } from "../../../components/FileTile";
import { PageLink } from "../../../components/PageLink";
import { StatGrid } from "../../../components/StatGrid";
import { ThingId } from "../../../components/ThingId";
import { TileShelf } from "../../../components/TileShelf";
import type { Translate } from "../../../lib/dict";
import type { Collectible } from "../../../lib/tft-collection";
import { clearPicture, fileUrl, fullPicture, pictureOf } from "../../../lib/version-pictures";
import { wordFor } from "../../../lib/words";
import type { CollectionState } from "../state/collection";
import type { Listed, WholeLook } from "../state/files";
import { langOf } from "../state/library";
import { alikeOf } from "../state/lists";
import { Levels } from "./Levels";
import { PageHeader } from "./PageHeader";
import { LOOKS, layoutOf, PAGE_SHAPES } from "./things";

/** ThingPage's props */
export interface ThingPageProps {
  t: Translate;
  state: CollectionState;
  /** as the list has it */
  listed: Listed;
  /** everything about it, when it is there */
  whole?: WholeLook;
}

/** where a species has many */
const MOST_ROWS = 3;

/** its name and picture stand at once, and the rest comes in one piece */
export const ThingPage: FunctionComponent<ThingPageProps> = (props) => {
  const { t, state, listed, whole } = props;
  const { kind, thing } = listed;
  const shown = state.level.value ?? thing.levels[0];
  const level = whole?.levels.find(({ key }) => key === shown.key);
  const isCutOut = LOOKS[kind] !== undefined;

  return (
    <>
      <PageHeader t={t} state={state} whole={level} />
      <ArtPage
        shape={PAGE_SHAPES[kind]}
        look={LOOKS[kind]}
        picture={(isCutOut ? clearPicture : fullPicture)(state.version, shown.picture)}
        label={t("fullPicture")}
      >
        {level && <About {...props} level={level} />}
      </ArtPage>
      {level ? (
        <>
          <Files t={t} state={state} level={level} name={thing.name} />
          <Alike {...props} />
          <div class="look-ids">
            <ThingId key={level.key} id={level.key} copy={t("copyKey")} />
            <ThingId key={level.id} id={level.id} copy={t("copyId")} />
          </div>
        </>
      ) : (
        <div class="page-rest" aria-busy />
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ThingPage.displayName = "ThingPage";
}

/** beside the picture; what the files do not say is left out */
function About({ level, ...props }: ThingPageProps & { level: Collectible }) {
  const { t, state, listed } = props;
  const { name, rarity, itemId } = level;
  const description = level.description === name ? "" : (level.description ?? "");
  return (
    <>
      {description && (
        <p class="about-text" lang={langOf(state, description)}>
          {description}
        </p>
      )}
      <Levels t={t} state={state} levels={listed.thing.levels} />
      <StatGrid
        stats={[
          { id: "rarity", name: t("filter_rarity"), value: wordFor(t, "rarity", rarity) },
          { id: "number", name: t("number"), value: String(itemId) },
        ]}
      />
      <Features {...props} />
    </>
  );
}

/** each leads to the list of all that have it */
function Features({ t, state, listed: { kind, thing } }: ThingPageProps) {
  if (thing.tags.length === 0) {
    return null;
  }
  return (
    <div class="look-features" role="group" aria-label={t("filter_feature")}>
      {thing.tags.map(({ key, name }) => (
        <PageLink
          key={key}
          state={state}
          to={{ kind, key: "", filters: { feature: [key] } }}
          class="chip"
          lang={langOf(state, name)}
        >
          {name}
        </PageLink>
      ))}
    </div>
  );
}

/** the pictures of a level, each once */
function picturesOf({ picture, icon, circleIcon, rewardIcon }: Collectible) {
  const titles = new Map<string, string>();
  for (const [id, path] of Object.entries({ picture, icon, circleIcon, rewardIcon })) {
    if (path && !titles.has(path)) {
      titles.set(path, `art_${id}`);
    }
  }
  return [...titles].map(([path, title]) => ({ path, title }));
}

/** Files' props */
interface FilesProps {
  t: Translate;
  state: CollectionState;
  level: Collectible;
  name: string;
}

function Files({ t, state, level, name }: FilesProps) {
  const pictures = picturesOf(level);
  return pictures.length > 0 ? (
    <section class="numbers-group">
      <h3>{t("files")}</h3>
      <div class="file-tiles">
        {pictures.map(({ path, title }) => (
          <FileTile
            key={path}
            href={fileUrl(state.version, path)}
            fileName={fileNameOf(name, t(title), path)}
            title={t(title)}
            ratio={1}
            source={pictureOf(state.version, path, 320)}
          />
        ))}
      </div>
    </section>
  ) : null;
}

function Alike({ t, state, listed: { kind, thing } }: ThingPageProps) {
  const { family } = thing;
  return family ? (
    <TileShelf
      state={state}
      title={family.name}
      lang={langOf(state, family.name)}
      to={{ kind, key: "", filters: { of: [family.key] } }}
      things={alikeOf(state.entries.value, thing).filter((other) => other.thing.id !== thing.id)}
      layout={layoutOf(t, state, kind)}
      mostRows={MOST_ROWS}
    />
  ) : null;
}
