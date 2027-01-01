// The sounds of a skin of League or of a shared bank: a card per moment, or why there are none.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { recordingsIn } from "../state/service";
import type { Sounds } from "../state/sounds";
import { Notice } from "./Notice";
import { SoundGroups } from "./SoundGroups";

/** EventGroups's props */
export interface EventGroupsProps {
  t: Translate;
  sounds: Sounds;
}

export const EventGroups: FunctionComponent<EventGroupsProps> = ({ t, sounds }) => {
  const isWaiting = sounds.status.value === "waiting";
  if (!sounds.sounds.value && isWaiting) {
    return <SoundGroups t={t} player={sounds.player} />;
  }

  const groups = sounds.groups.value;
  if (!sounds.sounds.value || groups.length === 0) {
    return <Notice t={t} sounds={sounds} status={sounds.status.value} />;
  }
  return (
    <SoundGroups
      t={t}
      player={sounds.player}
      isWaiting={isWaiting}
      groups={groups.map(({ moment, events }) => ({
        key: moment,
        title: t(`m_${moment}`),
        count: recordingsIn(events),
        rows: events.map((event) => ({
          key: `${event.name}/${event.label}`,
          title: event.title,
          note: event.name || undefined,
          takes: [{ language: "", tracks: sounds.tracksOf(event) }],
        })),
      }))}
    />
  );
};

if (import.meta.env.MODE === "development") {
  EventGroups.displayName = "EventGroups";
}
