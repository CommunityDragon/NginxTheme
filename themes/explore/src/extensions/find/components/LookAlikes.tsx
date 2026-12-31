// The wall of pictures that look like what was asked for. Each leads to its file, and to others like it.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { t as siteText } from "../../../api";
import { ArtTile } from "../../../components/ArtTile";
import { Icon } from "../../../components/Icon";
import { InnerLink } from "../../../components/InnerLink";
import { splitPath } from "../../../lib/file-url";
import type { Question } from "../state/address";
import type { Finder } from "../state/finder";
import { folderOf, nameOf, smallOf } from "../state/pictures";
import type { FoundPicture } from "../state/service";
import type { FindProps } from "./FindView";
import { Trouble } from "./Trouble";

/** LookAlikes's props */
export interface LookAlikesProps extends FindProps {
  title: string;
}

/** the tiles before somebody wants more, and those that hold the places */
const FIRST = 24;
const PLACES = Array.from({ length: FIRST }, (_, place) => place);

/** the places are held until the answer is there; those of the question before stay, dimmed */
export const LookAlikes: FunctionComponent<LookAlikesProps> = ({ t, finder, title }) => {
  const isWaiting = finder.status.value === "waiting";
  const pictures = finder.alike.value;
  const isEmpty = pictures.length === 0;
  if (isEmpty && !isWaiting) {
    return <Trouble t={t} finder={finder} />;
  }

  return (
    <section class="numbers-group" aria-busy={isWaiting}>
      <h3>
        {title}{" "}
        <span class="num" role="status">
          {isWaiting ? t("searching") : pictures.length}
        </span>
      </h3>
      {isEmpty ? (
        <div class="art-tiles">
          {PLACES.map((place) => (
            <span key={place} class="art-tile is-square">
              <ArtTile />
            </span>
          ))}
        </div>
      ) : (
        <Wall t={t} finder={finder} pictures={pictures} isWaiting={isWaiting} />
      )}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  LookAlikes.displayName = "LookAlikes";
}

/** Wall's props */
interface WallProps extends FindProps {
  pictures: FoundPicture[];
  isWaiting: boolean;
}

function Wall({ t, finder, pictures, isWaiting }: WallProps) {
  const [isAll, setAll] = useState(false);
  const shown = isAll ? pictures : pictures.slice(0, FIRST);
  return (
    <>
      <div class={isWaiting ? "art-tiles find-wall is-waiting" : "art-tiles find-wall"}>
        {shown.map((picture) => (
          <Tile key={nameOf(picture)} finder={finder} picture={picture} />
        ))}
      </div>
      {shown.length < pictures.length && (
        <button type="button" class="btn" onClick={() => setAll(true)}>
          {t("more")}
        </button>
      )}
    </>
  );
}

function Tile({ finder, picture }: { finder: Finder; picture: FoundPicture }) {
  const question: Question = { kind: "like", like: nameOf(picture) };
  const { game, path, width, height } = picture;
  return (
    <div class="find-tile">
      <a class="art-tile is-square" href={folderOf(picture)} title={path}>
        <ArtTile
          thing={{
            name: splitPath(path).name,
            source: smallOf(picture, 320),
            look: "is-checked is-whole",
            about: (
              <span class="num">
                {siteText(`games.${game}Short`)} · {`${width} × ${height}`}
              </span>
            ),
          }}
        />
      </a>
      <InnerLink
        class="find-tile__similar"
        href={finder.linkTo(question)}
        title={siteText("pictures.similar")}
        onPick={() => finder.open(question)}
      >
        <Icon name="scan" />
      </InnerLink>
    </div>
  );
}
