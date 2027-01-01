// A game's home page (/tft/): what is live, and everything there is to see of it, in groups. All its versions and
// the popular files come up in a sheet.
import GAMES from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { LibraryGroups } from "../../../components/LibraryGroups";
import type { SheetSwitch } from "../../../lib/sheet-switch";
import type { Releases } from "../state/releases";
import { ChannelCard } from "./ChannelCard";
import { PatchesCard } from "./PatchesCard";
import { PopularSheet } from "./PopularSheet";
import { VersionsSheet } from "./VersionsSheet";
import { YourFiles } from "./YourFiles";

/** GameHome's props */
export interface GameHomeProps {
  game: string;
  CD: CDGlobal;
  /** missing until they are read: bars in their places */
  releases?: Releases;
  /** there were bars, so what comes in their places fades in */
  isFadingIn: boolean;
  versions: SheetSwitch;
  popular: SheetSwitch;
}

/** only what is live has to be read from the server; the rest is there at once */
export const GameHome: FunctionComponent<GameHomeProps> = (props) => {
  const { game, CD, releases, isFadingIn, versions, popular } = props;
  const hasPbe = releases ? releases.pbe !== undefined : GAMES[game].cards.pbe !== undefined;
  const live = `${game}/latest`;
  return (
    <div class={isFadingIn ? "game-home is-fading-in" : "game-home"}>
      <div class={hasPbe ? "game-home__now" : "game-home__now game-home__now--live"}>
        <ChannelCard game={game} channel="latest" state={releases?.live} CD={CD} />
        {hasPbe && <ChannelCard game={game} channel="pbe" state={releases?.pbe} CD={CD} />}
        <PatchesCard game={game} releases={releases} onAll={versions.open} />
      </div>
      <LibraryGroups
        version={live}
        without={["patches"]}
        more={{
          files: (
            <>
              <a href={`/${live}/`}>{t("library.browse")}</a>
              <button type="button" onClick={popular.open}>
                {t("land.popular")}
              </button>
            </>
          ),
        }}
      />
      <YourFiles CD={CD} />
      <VersionsSheet sheet={versions} game={game} releases={releases} CD={CD} />
      <PopularSheet sheet={popular} game={game} releases={releases} CD={CD} />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  GameHome.displayName = "GameHome";
}
