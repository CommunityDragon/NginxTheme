// The sheet with every version of a game: those of the live major version as tiles, the earlier ones folded
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { Tearsheet } from "../../../components/Tearsheet";
import { serviceUrl } from "../../../lib/service-url";
import type { SheetSwitch } from "../../../lib/sheet-switch";
import type { Folder } from "../state/digest";
import { when } from "../state/format";
import { byMajor, type Releases } from "../state/releases";
import { EarlierVersions } from "./EarlierVersions";
import { LastCheck } from "./LastCheck";
import { SpriteIcon } from "./SpriteIcon";
import { TimelinePlaceholder } from "./TimelinePlaceholder";

/** VersionsSheet's props */
export interface VersionsSheetProps {
  sheet: SheetSwitch;
  game: string;
  /** missing until they are read: bars */
  releases?: Releases;
  CD: CDGlobal;
}

/** how many rows of bars */
const BARS = 6;

/** its bar has the same list for programs */
export const VersionsSheet: FunctionComponent<VersionsSheetProps> = (props) => {
  const { sheet, game, releases, CD } = props;
  return (
    <Tearsheet
      label={t("library.versions")}
      size="narrow"
      isOpen={sheet.isOpen.value}
      onClose={sheet.close}
      bar={
        <>
          <h2>{t("library.versions")}</h2>
          <a class="versions-json" href={serviceUrl("json", `/${game}/`)}>
            <SpriteIcon name="json" class="i sm" />
            JSON
          </a>
        </>
      }
    >
      {releases ? (
        <Versions game={game} releases={releases} CD={CD} />
      ) : (
        <TimelinePlaceholder rows={BARS} />
      )}
    </Tearsheet>
  );
};

if (import.meta.env.MODE === "development") {
  VersionsSheet.displayName = "VersionsSheet";
}

/** Versions' props */
interface VersionsProps {
  game: string;
  releases: Releases;
  CD: CDGlobal;
}

function Versions({ game, releases, CD }: VersionsProps) {
  const { current, earlier } = byMajor(releases);
  return (
    <>
      {current.length === 0 && <p class="last-check">{t("land.noExport")}</p>}
      <div class="tiles">
        {current.map((folder) => (
          <a
            class={folder[0] === releases.liveFolder ? "tile tile--live" : "tile"}
            href={`/${game}/${folder[0]}/`}
            key={folder[0]}
          >
            <b class="num">{folder[0]}</b>
            <span>{dateOf(releases, folder, CD.lang)}</span>
          </a>
        ))}
      </div>
      {releases.checkedAt && <LastCheck checkedAt={releases.checkedAt} CD={CD} />}
      {!releases.pbe && <p class="last-check">{t("land.liveOnly")}</p>}
      {earlier.size > 0 && <EarlierVersions game={game} majors={earlier} CD={CD} />}
    </>
  );
}

function dateOf({ undated, pbeFolder }: Releases, [folder, time]: Folder, lang: string) {
  if (undated.has(folder)) {
    return t("land.noDate");
  }
  return folder === pbeFolder ? `PBE · ${when(time, lang)}` : when(time, lang);
}
