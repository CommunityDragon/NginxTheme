// The page's one player, as signals: what plays, where it is, and what comes after it.
import { signal } from "@preact/signals";

/** a file to play: its address, or how to get one for a recording that is a part of a larger file */
export interface Part {
  url: string | (() => Promise<string>);
  /** when it is known before the file is there */
  seconds?: number;
  /** how to save it, when it is no file that a link can lead to */
  file?: PartFile;
}

/** a part as a file for the visitor */
export interface PartFile {
  name: string;
  /** about how many bytes it has */
  size: number;
  load: (signal?: AbortSignal) => Promise<Uint8Array<ArrayBuffer>>;
}

/** something to play, in the order of the page */
export interface Track {
  /** its event and its number: a recording can be in more than one event */
  key: string;
  /** the event it is of, and the title of the event's group */
  title: string;
  moment: string;
  /** its number among the event's recordings, from 1, and how many there are */
  take: number;
  takes: number;
  /** one, or the lines of a conversation, which play one after the other */
  parts: Part[];
  /** the id of its line, for a link to it */
  line?: string;
}

/** an event's recordings in one language */
export interface Takes {
  language: string;
  /** the language's name, when there is more than one */
  label?: string;
  tracks: Track[];
}

/** an event on the page */
export interface SoundRow {
  key: string;
  title: string;
  /** of the title, when it is not in the page's language */
  lang?: string;
  /** the makers' name */
  note?: string;
  /** the picture of whom it is about */
  face?: string;
  takes: Takes[];
}

/** the events of a moment, in a card of their own */
export interface SoundGroup {
  key: string;
  title: string;
  /** how many recordings there are */
  count: number;
  rows: SoundRow[];
}

export type Player = ReturnType<typeof createPlayer>;

/** `trackList` is what the page shows now, in order: next and previous follow it */
export function createPlayer(trackList: () => Track[], ended: AbortSignal) {
  const audio = new Audio();
  const track = signal<Track | null>(null);
  /** the address of the file that plays, "" while there is none */
  const address = signal("");
  /** true from the press on, and between the parts of a conversation */
  const isPlaying = signal(false);
  const time = signal(0);
  const duration = signal(0);
  /** goes on to the next recording by itself */
  const isContinuous = signal(false);
  const hasFailed = signal(false);
  /** the place of the part that plays */
  let partAt = 0;
  /** goes up with every new file: an address that comes after the next press is not used */
  let turn = 0;
  let frame = 0;

  function fail() {
    isPlaying.value = false;
    hasFailed.value = true;
  }

  function load(url: string) {
    address.value = url;
    audio.src = url;
  }

  /** plays the file that is loaded */
  function start() {
    const own = turn;
    isPlaying.value = true;
    hasFailed.value = false;
    audio.play().catch((error: DOMException) => {
      // AbortError: another recording was picked before this one started
      if (own === turn && error.name !== "AbortError") {
        fail();
      }
    });
  }

  /** plays a file once its address is there, unless something else was picked or it was paused by then */
  async function startLater(findUrl: () => Promise<string>) {
    const own = turn;
    isPlaying.value = true;
    hasFailed.value = false;
    // Safari lets a page start a sound later only when it was loaded during the press
    audio.removeAttribute("src");
    audio.load();
    const url = await findUrl().catch(() => "");
    if (own !== turn) {
      return;
    }
    if (url === "") {
      fail();
      return;
    }
    load(url);
    if (isPlaying.value) {
      start();
    }
  }

  /** forgets the file that was loaded, and any that is on its way */
  function empty(next?: Part) {
    turn += 1;
    address.value = "";
    time.value = 0;
    duration.value = next?.seconds ?? 0;
  }

  /** shows something as what plays next, without starting it */
  function show(next: Track) {
    pause();
    audio.removeAttribute("src");
    empty(next.parts[0]);
    hasFailed.value = false;
    track.value = next;
  }

  function playPart(place: number) {
    const { [place]: part, [place + 1]: after } = track.value?.parts ?? [];
    if (!part) {
      return;
    }
    partAt = place;
    empty(part);
    if (typeof part.url === "string") {
      load(part.url);
      start();
    } else {
      startLater(part.url);
    }
    prepare(after);
  }

  function play(next: Track) {
    const isLoaded = track.value?.key === next.key && address.value !== "";
    track.value = next;
    if (isLoaded && !hasFailed.value && !audio.ended) {
      start();
    } else {
      playPart(0);
    }
  }

  const pause = () => {
    isPlaying.value = false;
    audio.pause();
  };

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
    empty();
    hasFailed.value = false;
    track.value = null;
  }

  /** the position moves with the screen; the audio itself tells it four times a second */
  function follow() {
    time.value = audio.currentTime;
    frame = requestAnimationFrame(follow);
  }

  /** the next line of a conversation, else the next recording when it plays on by itself */
  function goOn() {
    const isLast = !track.value || partAt + 1 >= track.value.parts.length;
    if (!isLast) {
      playPart(partAt + 1);
      return;
    }
    const goesOn = isContinuous.value && step(1);
    if (!goesOn) {
      isPlaying.value = false;
    }
  }

  const listen = (name: string, handler: () => void) =>
    audio.addEventListener(name, handler, { signal: ended });
  listen("play", () => {
    isPlaying.value = true;
    cancelAnimationFrame(frame);
    follow();
  });
  listen("pause", () => {
    cancelAnimationFrame(frame);
    // at its end a file pauses too: what comes after it decides then
    isPlaying.value = isPlaying.value && audio.ended;
  });
  listen("durationchange", () => {
    if (Number.isFinite(audio.duration)) {
      duration.value = audio.duration;
    }
  });
  listen("ended", () => {
    time.value = duration.value;
    goOn();
  });
  ended.addEventListener("abort", clear, { once: true });

  return {
    track,
    address,
    isPlaying,
    time,
    duration,
    isContinuous,
    hasFailed,
    show,
    toggle,
    step,
    seek,
    clear,
  };
}

/** gets the address of a part that comes later, so that it starts at once */
function prepare(part: Part | undefined) {
  if (part && typeof part.url !== "string") {
    part.url().catch(() => undefined); // it is asked for again when it is its turn
  }
}
