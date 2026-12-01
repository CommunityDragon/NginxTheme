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
      {[MAIN, ...OTHER].map((game, i) => {
        const version = ghostVersion(game);
        const versionLine = <span class="v">{i ? version : `${version} → ${version}`}</span>;
        return (
          <div class="next-patch-row" key={game}>
            <em />
            <div>
              <div class="pt">
                <b>
                  <GhostText>{gameName(game)}</GhostText>
                </b>
                <span class="cd">
                  <GhostText>
                    {i ? (
                      t("land.noEst")
                    ) : (
                      <>
                        <CountdownPart value={88} unit="day" lang={lang} />{" "}
                        <CountdownPart value={88} unit="hour" lang={lang} />
                      </>
                    )}
                  </GhostText>
                </span>
              </div>
              <p>
                <GhostText>
                  {i ? (
                    <>
                      {versionLine}{" "}
                      {t("land.npOne", { t: span(0.9, lang), g: shortGameName(game) })}
                    </>
                  ) : (
                    <>
                      {versionLine}{" "}
                      {hasPlusMinus()
                        ? keepPlusMinus(
                            t("land.npExpPm", {
                              d: date(now + 12 * DAY_MS, lang, WEEKDAY_DATE),
                              pm: days(1.2, lang),
                            }),
                          )
                        : t("land.npExp", {
                            d: date(now + 12 * DAY_MS, lang, WEEKDAY_DATE),
                          })}{" "}
                      · {t("land.npEvery", { n: days(14, lang) })}
                    </>
                  )}
                </GhostText>
              </p>
              <div class="track" />
              <div class="ends">
                <span>
                  <GhostText>{`${version} · ${date(now - 2 * DAY_MS, lang, SHORT_DATE)}`}</GhostText>
                </span>
                {!i && (
                  <span>
                    <GhostText>88%</GhostText>
                  </span>
                )}
                <span>
                  <GhostText>
                    {`${version} · ${i ? t("land.npUnknown") : date(now + 12 * DAY_MS, lang, SHORT_DATE)}`}
                  </GhostText>
                </span>
              </div>
            </div>
          </div>
        );
      })}
      {/* the same sentence either way, so it is there already (and wraps as it will) */}
      <p class="how">{tn("land.npHow", RECENT_PATCHES)}</p>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  NextPatchesPlaceholder.displayName = "NextPatchesPlaceholder";
}
