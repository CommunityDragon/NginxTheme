// The page's one player, as signals: which recording, where it is, and what comes after it.
import { signal } from "@preact/signals";

/** a recording in the order of the page */
export interface Track {
  /** its event and its number: a recording can be in more than one event */
  key: string;
  /** the event it is of, and the event's group */
  title: string;
  moment: string;
  /** its number among the event's recordings, from 1, and how many there are */
  take: number;
  takes: number;
  url: string;
  seconds: number;
}

export type Player = ReturnType<typeof createPlayer>;

/** `trackList` is what the page shows now, in order: next and previous follow it */
export function createPlayer(trackList: () => Track[], ended: AbortSignal) {
  const audio = new Audio();
  const track = signal<Track | null>(null);
  const isPlaying = signal(false);
  const time = signal(0);
  const duration = signal(0);
  /** goes on to the next recording by itself */
  const isContinuous = signal(false);
  const hasFailed = signal(false);
  let frame = 0;

  function play(next: Track) {
    if (track.value?.key !== next.key) {
      audio.src = next.url;
      time.value = 0;
      duration.value = next.seconds;
    }
    track.value = next;
    hasFailed.value = false;
    audio.play().catch((error: DOMException) => {
      // AbortError: another recording was picked before this one started
      hasFailed.value = error.name !== "AbortError";
    });
  }

  const pause = () => audio.pause();

  /** plays a recording, or pauses the one that plays */
  function toggle(picked: Track | null = track.value ?? trackList()[0] ?? null) {
    if (!picked) {
      return;
    }
    if (isPlaying.value && track.value?.key === picked.key) {
      pause();
    } else {
      play(picked);
    }
  }

  /** the recording some places further on the page; nothing past the ends */
  function step(places: number) {
    const list = trackList();
    const at = list.findIndex(({ key }) => key === track.value?.key);
    const next = list[at + places];
    if (at >= 0 && next) {
      play(next);
    }
    return Boolean(next);
  }

  function seek(seconds: number) {
    audio.currentTime = seconds;
    time.value = seconds;
  }

  /** stops, and forgets the recording: its list is gone */
  function clear() {
    pause();
    audio.removeAttribute("src");
    track.value = null;
    time.value = 0;
    duration.value = 0;
    hasFailed.value = false;
  }

  /** the position moves with the screen; the audio itself tells it four times a second */
  function follow() {
    time.value = audio.currentTime;
    frame = requestAnimationFrame(follow);
  }

  const listen = (name: string, handler: () => void) =>
    audio.addEventListener(name, handler, { signal: ended });
  listen("play", () => {
    isPlaying.value = true;
    cancelAnimationFrame(frame);
    follow();
  });
  listen("pause", () => {
    isPlaying.value = false;
    cancelAnimationFrame(frame);
  });
  listen("durationchange", () => {
    if (Number.isFinite(audio.duration)) {
      duration.value = audio.duration;
    }
  });
  listen("ended", () => {
    time.value = duration.value;
    if (isContinuous.value) {
      step(1);
    }
  });
  ended.addEventListener("abort", clear, { once: true });

  return {
    track,
    isPlaying,
    time,
    duration,
    isContinuous,
    hasFailed,
    toggle,
    step,
    seek,
    clear,
  };
}
