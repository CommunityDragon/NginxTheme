// A guardian, a board, a card back, an emote or an icon: its picture in full, what the game says about it,
// what it looks like in a match, and what else is in its collection.
import type { FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { ArtPage } from "../../../components/ArtPage";
import { ArtTiles } from "../../../components/ArtTiles";
import { ModelLink } from "../../../components/ModelLink";
import { StatGrid } from "../../../components/StatGrid";
import type { Stat } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { nameList } from "../../../lib/name-list";
import { dayText } from "../../../lib/runeterra";
import { clearPicture, fullPicture } from "../../../lib/version-pictures";
import { type CollectibleKind, PARAMETERS } from "../state/address";
import type { CardsState } from "../state/cards";
import { alongWith, type ListedCollectible } from "../state/collectibles";
import { langOf, rarityText, regionNames } from "../state/names";
import { CollectionLink } from "./CollectionLink";
import { collectibleTile, LOOKS, largePictureOf, PAGE_SHAPES, SHAPES } from "./collectibles";
import { PageHeader } from "./PageHeader";
import { WidePictures } from "./WidePictures";

/** CollectiblePage's props */
export interface CollectiblePageProps {
  t: Translate;
  state: CardsState;
  listed: ListedCollectible;
}

/** those that the 3D view has models of */
const IN_3D: CollectibleKind[] = ["guardians", "boards"];

/** what the game's files do not say is left out */
export const CollectiblePage: FunctionComponent<CollectiblePageProps> = (props) => {
  const { t, state, listed } = props;
  const { kind, thing } = listed;
  const { collection } = thing;
  // the boards of the labs have their name for a text
  const description = thing.description === thing.name ? "" : thing.description;
  const facts = factsOf(props);

  return (
    <>
      <PageHeader
        t={t}
        state={state}
        subtitle={
          <>
            {t(PARAMETERS[kind])}
            {collection && " · "}
            {collection && <CollectionLink state={state} thing={thing} />}
          </>
        }
      >
        {IN_3D.includes(kind) && (
          <ModelLink
            version={state.version}
            id={thing.id}
            isListed
            text={siteText("details.model")}
          />
        )}
      </PageHeader>

      <ArtPage
        shape={PAGE_SHAPES[kind]}
        look={LOOKS[kind]}
        picture={pictureFor(state, listed)}
        label={t("fullPicture")}
      >
        {(facts.length > 0 || description) && (
          <>
            {facts.length > 0 && <StatGrid stats={facts} />}
            {description && (
              <p class="about-text" lang={langOf(state, description)}>
                {description}
              </p>
            )}
          </>
        )}
      </ArtPage>
      {"pictures" in thing && (
        <WidePictures
          t={t}
          title={t("inMatch")}
          version={state.version}
          pictures={thing.pictures}
        />
      )}
      {kind === "guardians" && thing.background && (
        <WidePictures
          t={t}
          title={t("background")}
          version={state.version}
          pictures={[thing.background]}
        />
      )}
      {alongWith(state, thing).map(({ kind: other, things }) => (
        <ArtTiles
          key={other}
          title={`${t(other)}: ${collection}`}
          shape={SHAPES[other]}
          tiles={things.map((one) => ({
            key: one.id,
            link: state.linkTo({ kind: other, key: one.id }),
            thing: collectibleTile(t, state, { kind: other, thing: one } as ListedCollectible),
          }))}
        />
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  CollectiblePage.displayName = "CollectiblePage";
}

/** a board's is the large one that shows while a match loads: those of a match are below it */
function pictureFor({ version }: CardsState, listed: ListedCollectible) {
  const { kind, thing } = listed;
  if (kind === "guardians") {
    return fullPicture(version, largePictureOf(listed));
  }
  return kind === "boards"
    ? fullPicture(version, thing.background ?? largePictureOf(listed))
    : clearPicture(version, thing.picture);
}

function factsOf({ t, state, listed: { kind, thing } }: CollectiblePageProps): Stat[] {
  const { rarity, price, released, isFree, isLegacy, isCollectible } = thing;
  const available = [
    isFree && t("fromStart"),
    isLegacy && t("legacy"),
    !isCollectible && t("unowned"),
  ];
  const facts = {
    rarity: rarity && rarityText(t, state, rarity),
    price: price !== null && t("coins", { n: price.toLocaleString(window.CD.lang) }),
    released: released && dayText(released),
    region: kind === "icons" && thing.region && regionNames(state, [thing.region]).join(""),
    available: nameList(available.filter((name) => name !== false)),
  };
  return Object.entries(facts).flatMap(([id, value]) =>
    value ? [{ id, name: t(id), value }] : [],
  );
}
