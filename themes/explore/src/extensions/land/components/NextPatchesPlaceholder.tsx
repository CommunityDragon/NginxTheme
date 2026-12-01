// Each row as the real one reads today (the main game's estimate first, the others with one patch
// and no estimate yet), its words as ghosts, so a title, sentence or end wraps where the real one
// will
import { MAIN, OTHER } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../core/i18n";
import {
  DAY_MS,
  date,
  days,
  gameName,
  hasPlusMinus,
  keepPlusMinus,
  SHORT_DATE,
  shortGameName,
  span,
  WEEKDAY_DATE,
} from "../state/format";
import { RECENT_PATCHES } from "../state/next-patch";
import { ghostVersion } from "../state/placeholders";
import { CountdownPart } from "./CountdownPart";
import { GhostText } from "./GhostText";

/** NextPatchesPlaceholder's props */
export interface NextPatchesPlaceholderProps {
  /** the page's language */
  lang: string;
}

/** the next-patch rows as the real ones read today, their words as ghosts */
export const NextPatchesPlaceholder: FunctionComponent<NextPatchesPlaceholderProps> = ({
  lang,
}) => {
  const now = Date.now();
  return (
    <div class="np is-placeholder" aria-hidden="true">
      {[MAIN, ...OTHER].map((game, i) => (
        <GhostRow key={game} game={game} isMain={i === 0} lang={lang} now={now} />
      ))}
      {/* the same sentence either way, so it is there already (and wraps as it will) */}
      <p class="how">{tn("land.npHow", RECENT_PATCHES)}</p>
    </div>
  );
};

/** what one ghost row needs */
interface GhostRowProps {
  /** the game's id */
  game: string;
  /** the main game's row has an estimate; the others have one patch and none yet */
  isMain: boolean;
  /** the page's language */
  lang: string;
  /** the time the placeholder was drawn */
  now: number;
}

/** one next-patch row as the real one reads today, its words as ghosts */
function GhostRow({ game, isMain, lang, now }: GhostRowProps) {
  const version = ghostVersion(game);
  const versionLine = <span class="v">{isMain ? `${version} → ${version}` : version}</span>;
  return (
    <div class="next-patch-row">
      <em />
      <div>
        <div class="pt">
          <b>
            <GhostText>{gameName(game)}</GhostText>
          </b>
          <span class="cd">
            <GhostText>{isMain ? <GhostCountdown lang={lang} /> : t("land.noEst")}</GhostText>
          </span>
        </div>
        <p>
          <GhostText>
            {isMain ? (
              <>
                {versionLine} <GhostEstimate lang={lang} now={now} />
              </>
            ) : (
              <>
                {versionLine} {t("land.npOne", { t: span(0.9, lang), g: shortGameName(game) })}
              </>
            )}
          </GhostText>
        </p>
        <div class="track" />
        <GhostEnds version={version} isMain={isMain} lang={lang} now={now} />
      </div>
    </div>
  );
}

/** the main game's countdown, its widest likely form */
function GhostCountdown({ lang }: { lang: string }) {
  return (
    <>
      <CountdownPart value={88} unit="day" lang={lang} />{" "}
      <CountdownPart value={88} unit="hour" lang={lang} />
    </>
  );
}

/** the main game's estimate sentence, for a patch 12 days out */
function GhostEstimate({ lang, now }: { lang: string; now: number }) {
  const expected = date(now + 12 * DAY_MS, lang, WEEKDAY_DATE);
  return (
    <>
      {hasPlusMinus()
        ? keepPlusMinus(t("land.npExpPm", { d: expected, pm: days(1.2, lang) }))
        : t("land.npExp", { d: expected })}{" "}
      · {t("land.npEvery", { n: days(14, lang) })}
    </>
  );
}

/** what the ends under the track need */
interface GhostEndsProps {
  /** the version both ends show */
  version: string;
  /** only the main game's row has a progress figure and an expected date */
  isMain: boolean;
  /** the page's language */
  lang: string;
  /** the time the placeholder was drawn */
  now: number;
}

/** the last patch, the progress and the next patch under the track */
function GhostEnds({ version, isMain, lang, now }: GhostEndsProps) {
  const nextEnd = isMain ? date(now + 12 * DAY_MS, lang, SHORT_DATE) : t("land.npUnknown");
  return (
    <div class="ends">
      <span>
        <GhostText>{`${version} · ${date(now - 2 * DAY_MS, lang, SHORT_DATE)}`}</GhostText>
      </span>
      {isMain && (
        <span>
          <GhostText>88%</GhostText>
        </span>
      )}
      <span>
        <GhostText>{`${version} · ${nextEnd}`}</GhostText>
      </span>
    </div>
  );
}

if (import.meta.env.MODE === "development") {
  NextPatchesPlaceholder.displayName = "NextPatchesPlaceholder";
}
