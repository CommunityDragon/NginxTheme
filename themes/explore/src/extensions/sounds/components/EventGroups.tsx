// The sounds: a card per moment with a row per event, or why there are none.

import { useComputed } from "@preact/signals";
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { clock, isLong } from "../state/clock";
import type { NamedEvent } from "../state/moments";
import type { Player, Track } from "../state/player";
import { recordingsIn } from "../state/service";
import type { Sounds } from "../state/sounds";
import { Notice } from "./Notice";

/** EventGroups's props */
export interface EventGroupsProps {
  t: Translate;
  sounds: Sounds;
}

/** the cards; the ones before stay, dimmed, while the next are on their way */
export const EventGroups: FunctionComponent<EventGroupsProps> = ({ t, sounds }) => {
  const status = sounds.status.value;
  if (!sounds.sounds.value && status === "waiting") {
    return <Placeholder t={t} />;
  }

  const groups = sounds.groups.value;
  if (!sounds.sounds.value || groups.length === 0) {
    return <Notice t={t} sounds={sounds} />;
  }

  return (
    <div class={`sounds-groups${status === "waiting" ? " is-waiting" : ""}`}>
      {groups.map(({ moment, events }) => (
        <section key={moment} class="sounds-group">
          <h3>
            {t(`m_${moment}`)} <span class="num">{recordingsIn(events)}</span>
          </h3>
          <div class="sounds-group__events">
            {events.map((event) => (
              <EventRow key={`${event.name}/${event.label}`} t={t} sounds={sounds} event={event} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  EventGroups.displayName = "EventGroups";
}

/** an event's title and a button per recording */
function EventRow({ t, sounds, event }: EventGroupsProps & { event: NamedEvent }) {
  return (
    <div class="sound-event">
      <span class="sound-event__title" title={event.name || undefined}>
        {event.title}
      </span>
      <div class="sound-event__takes">
        {sounds.tracksOf(event).map((track) => (
          <TakeButton key={track.key} t={t} player={sounds.player} track={track} />
        ))}
      </div>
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

/** plays a recording; it shows how long it is */
function TakeButton({ t, player, track }: { t: Translate; player: Player; track: Track }) {
  const isCurrent = useComputed(() => player.track.value?.key === track.key).value;
  const isPlaying = useComputed(() => isCurrent && player.isPlaying.value).value;
  return (
    <button
      type="button"
      class={`sound-event__take${isCurrent ? " is-current" : ""}`}
      aria-pressed={isPlaying}
      aria-label={`${t(isPlaying ? "pause" : "play")}: ${track.title}, ${track.take}`}
      onClick={() => player.toggle(track)}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d={isPlaying ? "M4 3h3v10H4zM9 3h3v10H9z" : "M5 3l8 5-8 5z"} />
      </svg>
      <span class="num">
        {isLong(track.seconds) ? clock(track.seconds) : secondsShort.format(track.seconds)}
      </span>
    </button>
  );
}

const CARDS = ["a", "b", "c"];

/** empty cards until the first sounds are there */
function Placeholder({ t }: { t: Translate }) {
  return (
    <div class="sounds-groups" role="status" aria-busy="true" aria-label={t("loading")}>
      {CARDS.map((card) => (
        <div key={card} class="sounds-group sounds-group--empty" />
      ))}
    </div>
  );
}
