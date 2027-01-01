// The sounds of every page here: a card per moment with a row per event, and a button for each recording.
import { useComputed } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { RowsInSight } from "../../../components/RowsInSight";
import type { Translate } from "../../../lib/dict";
import { clock, isLong } from "../state/clock";
import type { Player, SoundGroup, SoundRow, Takes, Track } from "../state/player";

/** SoundGroups' props */
export interface SoundGroupsProps {
  t: Translate;
  player: Player;
  /** empty cards stand in their place without them */
  groups?: SoundGroup[];
  /** others are on their way */
  isWaiting?: boolean;
  /** on a wide screen two rows beside each other, when they have only a few recordings */
  inColumns?: boolean;
  /** a single language with many takes, sometimes hundreds in one event */
  isEffect?: boolean;
}

const LONG_LIST = 32;
const MANY_TAKES = 100;
const CARD_HEIGHT = 56;
const PER_ROW = 3;

const CARDS = ["a", "b", "c"];

/** so many recordings fit in half of the width */
const MOST_IN_HALF = 3;

/** the cards; the ones before stay, dimmed, while the next are on their way */
export const SoundGroups: FunctionComponent<SoundGroupsProps> = (props) => {
  const { t, player, groups, isWaiting, inColumns } = props;
  if (!groups) {
    return (
      <div class="sounds-groups" role="status" aria-busy="true" aria-label={t("loading")}>
        {CARDS.map((card) => (
          <div key={card} class="sounds-group sounds-group--empty" />
        ))}
      </div>
    );
  }

  return (
    <div class={`sounds-groups${isWaiting ? " is-waiting" : ""}`}>
      {groups.map(({ key, title, count, rows }) => (
        <section key={key} class="sounds-group">
          <h3>
            {title} <span class="num">{count}</span>
          </h3>
          {props.isEffect && (rows.length > LONG_LIST || count > MANY_TAKES) ? (
            <LongGroup rows={rows} player={player} t={t} />
          ) : (
            <div class={inColumns ? "sounds-group__events in-columns" : "sounds-group__events"}>
              {rows.map((row) => (
                <Row key={row.key} t={t} player={player} row={row} />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SoundGroups.displayName = "SoundGroups";
}

/** As many takes as fit on a phone. Keep the playing row in the document for links and keyboard focus. */
function LongGroup({ t, player, rows }: SoundGroupsProps & { rows: SoundRow[] }) {
  const parts = rows.flatMap((row) => {
    const [takes] = row.takes;
    return Array.from({ length: Math.ceil(takes.tracks.length / PER_ROW) }, (_, index) => {
      const first = index * PER_ROW;
      const tracks = takes.tracks.slice(first, first + PER_ROW);
      return { ...row, key: tracks[0].key, takes: [{ ...takes, tracks }] };
    });
  });
  const current = player.track.value?.key;
  const picked = parts.findIndex(({ takes }) =>
    takes[0].tracks.some((track) => track.key === current),
  );

  return (
    <div class="sounds-group__long">
      <RowsInSight
        things={parts}
        keyOf={(part) => part.key}
        rowHeight={() => CARD_HEIGHT}
        picked={picked}
      >
        {(row) => <Row t={t} player={player} row={row} />}
      </RowsInSight>
    </div>
  );
}

/** an event's title and a button per recording, in one language or in two under each other */
function Row({ t, player, row }: { t: Translate; player: Player; row: SoundRow }) {
  const { title, lang, note, face, takes } = row;
  const [{ label, tracks }] = takes;
  const most = Math.max(...takes.map((one) => one.tracks.length));
  const isLongRow = most > (label ? 1 : MOST_IN_HALF);
  const isShortRow = !label && tracks.length === 1;
  return (
    <div class={`sound-event${isLongRow ? " is-long" : ""}${isShortRow ? " is-short" : ""}`}>
      <span class="sound-event__title" lang={lang} title={note}>
        {face && <img src={face} alt="" width={22} height={22} loading="lazy" />}
        {title}
      </span>
      <div class="sound-event__languages">
        {takes.map((one) => (
          <TakeRow key={one.language} t={t} player={player} takes={one} />
        ))}
      </div>
    </div>
  );
}

function TakeRow({ t, player, takes }: { t: Translate; player: Player; takes: Takes }) {
  const { label, tracks } = takes;
  // a conversation has no length before it plays: then none of its row says one
  const isCounted = tracks.some(({ parts }) => parts.length > 1 || !parts[0].seconds);
  return (
    <div class="sound-event__takes">
      {label && <span class="sound-event__language">{label}</span>}
      {tracks.map((track) => (
        <TakeButton key={track.key} t={t} player={player} track={track} isCounted={isCounted} />
      ))}
    </div>
  );
}

const secondsShort = new Intl.NumberFormat(window.CD.lang, {
  style: "unit",
  unit: "second",
  unitDisplay: "narrow",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** how long a recording is, or which one it is */
function labelOf({ parts, take }: Track, isCounted: boolean) {
  const [{ seconds = 0 }] = parts;
  if (isCounted) {
    return take.toLocaleString(window.CD.lang);
  }
  return isLong(seconds) ? clock(seconds) : secondsShort.format(seconds);
}

/** TakeButton's props */
interface TakeButtonProps {
  t: Translate;
  player: Player;
  track: Track;
  /** it says its number, and not how long it is */
  isCounted: boolean;
}

/** plays a recording */
function TakeButton({ t, player, track, isCounted }: TakeButtonProps) {
  const isCurrent = useComputed(() => player.track.value?.key === track.key).value;
  const isPlaying = useComputed(
    () => player.track.value?.key === track.key && player.isPlaying.value,
  ).value;

  const label = labelOf(track, isCounted);
  const said = isCounted ? [track.title, label] : [track.title, track.take, label];
  return (
    <button
      type="button"
      class={`sound-event__take${isCurrent ? " is-current" : ""}`}
      aria-pressed={isPlaying}
      aria-label={`${t(isPlaying ? "pause" : "play")}: ${said.join(", ")}`}
      onClick={() => player.toggle(track)}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d={isPlaying ? "M4 3h3v10H4zM9 3h3v10H9z" : "M5 3l8 5-8 5z"} />
      </svg>
      <span class="num">{label}</span>
    </button>
  );
}
