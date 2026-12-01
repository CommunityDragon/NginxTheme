// One game's next-patch row: a countdown and a track from its patch to the estimate, or why there
// is no estimate yet
import type { ComponentChildren, FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import {
  DAY_MS,
  date,
  days,
  gameBadge,
  gameColor,
  gameName,
  HOUR_MS,
  hasPlusMinus,
  keepPlusMinus,
  SHORT_DATE,
  shortGameName,
  span,
  WEEKDAY_DATE,
} from "../state/format";
import type { PatchEstimate } from "../state/next-patch";
import { CountdownPart } from "./CountdownPart";

/** NextPatchRow's props */
export interface NextPatchRowProps {
  /** the game's estimate */
  estimate: PatchEstimate;
  /** the page's language */
  lang: string;
}

/** a full track (%) */
const FULL_TRACK = 100;
/** a late patch's due mark stays between these (% of the track) */
const DUE_MARK_MIN = 45;
const DUE_MARK_MAX = 80;
/** a spread of this many days or more shows as "± n days" */
const MIN_SPREAD_DAYS = 0.5;

/** an estimate that counts from a dated patch */
type DatedEstimate = PatchEstimate & { current: string; since: number };
/** one with a pace too: a day the next patch is due */
type PacedEstimate = DatedEstimate & { next: number; averageDays: number };

/** one game's next patch: a countdown and a track to the estimate, or why there is none */
export const NextPatchRow: FunctionComponent<NextPatchRowProps> = ({ estimate, lang }) => {
  if (!isDated(estimate)) {
    return <NoEstimateRow game={estimate.game} />;
  }
  if (!isPaced(estimate)) {
    return <NoPaceRow estimate={estimate} lang={lang} />;
  }
  return <CountdownRow estimate={estimate} lang={lang} />;
};

if (import.meta.env.MODE === "development") {
  NextPatchRow.displayName = "NextPatchRow";
}

/** whether the estimate counts from a patch (not: no patch, no version or no date) */
function isDated(estimate: PatchEstimate): estimate is DatedEstimate {
  return Boolean(estimate.patchCount && estimate.current && estimate.since);
}

/** whether it has a pace too, so a day the next patch is due */
function isPaced(estimate: DatedEstimate): estimate is PacedEstimate {
  return Boolean(estimate.next) && estimate.averageDays !== undefined;
}

/** a game's part of the props */
interface GameProps {
  game: string;
}

/** a game without a dated patch: no estimate */
function NoEstimateRow({ game }: GameProps) {
  return (
    <div class="next-patch-row none" style={gameColor(game)} data-g={game}>
      <GameIcon game={game} />
      <div>
        <RowHead game={game}>{t("land.noEst")}</RowHead>
        <p>{t("land.npNone")}</p>
        <div class="track" />
      </div>
    </div>
  );
}

/** the game's badge, or an empty box without one */
function GameIcon({ game }: GameProps) {
  const src = gameBadge(game);
  return src ? <img src={src} alt="" /> : <em />;
}

/** RowHead's props */
interface RowHeadProps extends GameProps {
  /** the countdown, or why there is none */
  children: ComponentChildren;
}

/** the row's first line: the game's name and its countdown */
function RowHead({ game, children }: RowHeadProps) {
  return (
    <div class="pt">
      <b>{gameName(game)}</b>
      <span class="cd">{children}</span>
    </div>
  );
}

/** a row's props */
interface RowProps<Estimate extends PatchEstimate> {
  estimate: Estimate;
  /** the page's language */
  lang: string;
}

/** a game with patches but no pace yet: its patch, since when, and why there is no estimate */
function NoPaceRow({ estimate, lang }: RowProps<DatedEstimate>) {
  return (
    <a
      class="next-patch-row one"
      href={`/${estimate.game}/latest/`}
      style={gameColor(estimate.game)}
      data-g={estimate.game}
    >
      <GameIcon game={estimate.game} />
      <div>
        <RowHead game={estimate.game}>{t("land.noEst")}</RowHead>
        <p>
          <span class="v">{estimate.current}</span> {noPaceText(estimate, lang)}
        </p>
        <div class="track">
          <b />
        </div>
        <div class="ends">
          <span>
            {estimate.current} · {date(estimate.since, lang, SHORT_DATE)}
          </span>
          <span>
            {estimate.nextVersion} · {t("land.npUnknown")}
          </span>
        </div>
      </div>
    </a>
  );
}

/** why there is no pace: older patches have no date, too few gaps yet, or a single patch */
function noPaceText(estimate: DatedEstimate, lang: string) {
  const values = {
    t: span((Date.now() - estimate.since) / DAY_MS, lang),
    g: shortGameName(estimate.game),
  };
  if (estimate.hasUndated) {
    return t("land.npUndated", values);
  }
  if (estimate.fewGaps) {
    return t("land.npFew", values);
  }
  return t("land.npOne", values);
}

/** a countdown to the estimate (past it: how late it is) over a track from the patch to it */
function CountdownRow({ estimate, lang }: RowProps<PacedEstimate>) {
  const track = trackOf(estimate);
  return (
    <a
      class={track.late ? "next-patch-row late" : "next-patch-row"}
      href={`/${estimate.game}/latest/`}
      style={gameColor(estimate.game)}
      data-g={estimate.game}
    >
      <GameIcon game={estimate.game} />
      <div>
        <RowHead game={estimate.game}>
          <span>
            <CountdownParts distance={track.distance} lang={lang} />
          </span>
          {track.late && <small class="lt">{t("land.npLate")}</small>}
        </RowHead>
        <p>
          <span class="v">
            {estimate.current} → {estimate.nextVersion}
          </span>{" "}
          {dueText(estimate, track.late, lang)} ·{" "}
          {t("land.npEvery", { n: days(estimate.averageDays, lang) })}
        </p>
        <div class="track">
          <i style={`width:${track.duePercent}%`} />
          {track.late && <s style={`left:${track.duePercent}%`} />}
          <b style={`left:${track.progress}%`} />
        </div>
        {track.late ? (
          <LateEnds estimate={estimate} track={track} lang={lang} />
        ) : (
          <DueEnds estimate={estimate} track={track} lang={lang} />
        )}
      </div>
    </a>
  );
}

/** where a row's track stands */
interface Track {
  /** past the estimate: the row counts how late it is instead, and fills the track */
  late: boolean;
  /** to the estimate, or past it (ms) */
  distance: number;
  /** the track's fill (%) */
  progress: number;
  /** the estimate's mark on the track (%) */
  duePercent: number;
}

/** the countdown's distance and the track's fill and mark */
function trackOf({ since, next }: PacedEstimate): Track {
  const remaining = next - Date.now();
  const late = remaining <= 0;
  const progress = late ? FULL_TRACK : ((Date.now() - since) / (next - since)) * 100;
  return {
    late,
    distance: Math.abs(remaining),
    progress,
    duePercent: late ? lateDuePercent(since, next) : progress,
  };
}

/** late: the track runs from the patch to now, with a mark where it was due; the mark stays
 *  between 45% and 80% so the overrun and its label always fit (a patch twice as late as usual is
 *  rare) */
function lateDuePercent(since: number, next: number) {
  const due = ((next - since) / (Date.now() - since)) * 100;
  return Math.min(DUE_MARK_MAX, Math.max(DUE_MARK_MIN, due));
}

/** CountdownParts's props */
interface CountdownPartsProps {
  /** to the estimate, or past it (ms) */
  distance: number;
  lang: string;
}

/** the countdown's days and hours */
function CountdownParts({ distance, lang }: CountdownPartsProps) {
  return (
    <>
      <CountdownPart value={Math.floor(distance / DAY_MS)} unit="day" lang={lang} />{" "}
      <CountdownPart value={Math.floor((distance % DAY_MS) / HOUR_MS)} unit="hour" lang={lang} />
    </>
  );
}

/** when the patch was due (late), or when it is expected, ± its spread when that is wide enough */
function dueText(estimate: PacedEstimate, late: boolean, lang: string) {
  const dueDate = date(estimate.next, lang, WEEKDAY_DATE);
  if (late) {
    return t("land.npWas", { d: dueDate });
  }
  const spreadDays = estimate.spreadDays || 0;
  if (spreadDays >= MIN_SPREAD_DAYS && hasPlusMinus()) {
    return keepPlusMinus(t("land.npExpPm", { d: dueDate, pm: days(spreadDays, lang) }));
  }
  return t("land.npExp", { d: dueDate });
}

/** the ends' props */
interface EndsProps extends RowProps<PacedEstimate> {
  track: Track;
}

/** under a late track: the patch and the estimate up to the due mark, then how late it is */
function LateEnds({ estimate, track, lang }: EndsProps) {
  return (
    <div class="ends" style={`grid-template-columns:${track.duePercent}% minmax(0,1fr)`}>
      <span>
        <span>
          {estimate.current} · {date(estimate.since, lang, SHORT_DATE)}
        </span>
        <span>
          {estimate.nextVersion} · {date(estimate.next, lang, SHORT_DATE)}
        </span>
      </span>
      <span class="lv">
        <span>
          +<CountdownParts distance={track.distance} lang={lang} />
        </span>
      </span>
    </div>
  );
}

/** under the track: the patch, how far along it is, and the estimate */
function DueEnds({ estimate, track, lang }: EndsProps) {
  return (
    <div class="ends">
      <span>
        {estimate.current} · {date(estimate.since, lang, SHORT_DATE)}
      </span>
      <span>{Math.round(track.progress)}%</span>
      <span>
        {estimate.nextVersion} · {date(estimate.next, lang, SHORT_DATE)}
      </span>
    </div>
  );
}
