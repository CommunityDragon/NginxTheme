// Each row as the real one reads today (the main game's estimate first, the others with one patch
// and no estimate yet), its words as ghosts, so a title, sentence or end wraps where the real one
// will
import { MAIN, OTHER } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../../core/i18n";
import { DAY, date, days, name, pmOk, pmx, S, short, span, W } from "../../state/format";
import { KEEP } from "../../state/next-patch";
import { ghostVersion } from "../../state/placeholders";
import { CountdownPart } from "../countdown-part";
import { GhostText } from "../ghost-text";

export interface Props {
  /** the page's language */
  lang: string;
}

export const NextPatchesPlaceholder: FunctionComponent<Props> = ({ lang: l }) => {
  const now = Date.now();
  return (
    <div class="np is-placeholder" aria-hidden="true">
      {[MAIN, ...OTHER].map((k, i) => {
        const n = ghostVersion(k);
        const v = <span class="v">{i ? n : `${n} → ${n}`}</span>;
        return (
          <div class="next-patch-row" key={k}>
            <em />
            <div>
              <div class="pt">
                <b>
                  <GhostText>{name(k)}</GhostText>
                </b>
                <span class="cd">
                  <GhostText>
                    {i ? (
                      t("land.noEst")
                    ) : (
                      <>
                        <CountdownPart value={88} unit="day" lang={l} />{" "}
                        <CountdownPart value={88} unit="hour" lang={l} />
                      </>
                    )}
                  </GhostText>
                </span>
              </div>
              <p>
                <GhostText>
                  {i ? (
                    <>
                      {v} {t("land.npOne", { t: span(0.9, l), g: short(k) })}
                    </>
                  ) : (
                    <>
                      {v}{" "}
                      {pmOk()
                        ? pmx(
                            t("land.npExpPm", {
                              d: date(now + 12 * DAY, l, W),
                              pm: days(1.2, l),
                            }),
                          )
                        : t("land.npExp", {
                            d: date(now + 12 * DAY, l, W),
                          })}{" "}
                      · {t("land.npEvery", { n: days(14, l) })}
                    </>
                  )}
                </GhostText>
              </p>
              <div class="track" />
              <div class="ends">
                <span>
                  <GhostText>{`${n} · ${date(now - 2 * DAY, l, S)}`}</GhostText>
                </span>
                {!i && (
                  <span>
                    <GhostText>88%</GhostText>
                  </span>
                )}
                <span>
                  <GhostText>
                    {`${n} · ${i ? t("land.npUnknown") : date(now + 12 * DAY, l, S)}`}
                  </GhostText>
                </span>
              </div>
            </div>
          </div>
        );
      })}
      {/* the note is the same sentence either way, so it is there already (and wraps as it will) */}
      <p class="how">{tn("land.npHow", KEEP)}</p>
    </div>
  );
};

if (import.meta.env.MODE === "development")
  NextPatchesPlaceholder.displayName = "NextPatchesPlaceholder";
