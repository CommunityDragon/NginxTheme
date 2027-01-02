// The page's state: what is asked, the answer, and the browser's history of both. Words, one of our pictures and the
// game are in the address; a given picture is only in this tab's memory.
import { computed, signal } from "@preact/signals";
import { pageAddress } from "../../../lib/page-address";
import { newPage, pageDepth, scrollBack, slideTo, toWhereItWas } from "../../../lib/view-pages";
import {
  type Asked,
  cleanWords,
  isSame,
  type Question,
  readAddress,
  writeAddress,
} from "./address";
import { type AskOptions, createAnswers } from "./answers";
import { createExamples } from "./examples";
import { type Frame, WHOLE } from "./frame";
import { GAMES } from "./games";
import { createGivenPictures, numberInHistory, stateWith } from "./given";
import { type Asking, createLibrary, forGiven, forLike, forWords } from "./library";
import { isPlace, placesOf } from "./pictures";
import { type FoundPicture, SAME_FILE } from "./service";

/** how long typing and moving the frame pause before it asks */
const TYPING_REST_MS = 600;
const FRAME_REST_MS = 400;

const NOTHING: Question = { kind: "none" };

/** what createFinder needs */
interface FinderOptions {
  /** the first part of the page's folder, "" on the home page */
  folder: string;
  /** words to try */
  examples: string[];
  /** scrolls up to the start of the page */
  toStart: () => void;
  /** aborted when the page is over */
  ended: AbortSignal;
}

export type Finder = ReturnType<typeof createFinder>;

/** empty until it is told to `show` what the address says */
export function createFinder({ folder, examples, toStart, ended }: FinderOptions) {
  const folderGame = GAMES.find((game) => game === folder) ?? "";
  const given = createGivenPictures();
  const answers = createAnswers(ended);
  const library = createLibrary();

  const question = signal<Question>(NOTHING);
  const game = signal(folderGame);
  /** what is in the field: the words that are asked, or those that are still typed */
  const typed = signal("");
  /** the entry of the history that shows is done, so that the next words are another one */
  let isSettled = true;
  let depth = pageDepth();

  /** the page that the address and the history's entry say; a picture that is not kept any more has its number too */
  function placeNow(): Asked {
    const asked = readAddress(pageAddress.now().search, GAMES, folderGame);
    const id = numberInHistory();
    const isGiven = asked.question.kind === "none" && id !== undefined;
    return isGiven ? { ...asked, question: { kind: "given", id } } : asked;
  }

  function show(next: Asked) {
    question.value = next.question;
    game.value = next.game;
    typed.value = wordsOf(next.question);
    ask();
  }

  function writePlace() {
    const next = question.peek();
    const url = writeAddress({ question: next, game: game.peek() }, folderGame);
    history.replaceState(stateWith(next.kind === "given" ? next.id : undefined), "");
    pageAddress.write(url);
  }

  /** asks for what the page is about now */
  function ask(options?: AskOptions) {
    const asking = askingNow();
    const kept = asking && library.get(asking);
    if (kept) {
      answers.stop({ status: "done", found: kept });
    } else if (asking) {
      answers.ask((stopped) => library.ask(asking, stopped), options);
    } else {
      answers.stop({ status: isBeingRead() ? "waiting" : "idle", found: [] });
    }
  }

  function askingNow(): Asking | undefined {
    const asked = question.peek();
    switch (asked.kind) {
      case "words":
        return forWords(asked.words, game.peek());
      case "like":
        return forLike(asked.like, game.peek());
      case "given":
        return forGiven(asked.id, game.peek(), given.get(asked.id));
      default:
        return undefined;
    }
  }

  /** a given picture that cannot be asked for yet */
  function isBeingRead() {
    const asked = question.peek();
    const picture = asked.kind === "given" ? given.get(asked.id) : undefined;
    return picture !== undefined && picture.canvas === undefined;
  }

  /** another page of the view, which comes from the right */
  function open(next: Question) {
    isSettled = true;
    if (isSame(next, question.peek())) {
      ask();
      return;
    }
    newPage();
    slideTo("forward", () => become(next), toStart);
  }

  /** the page that shows is now about this */
  function become(next: Question) {
    depth = pageDepth();
    show({ question: next, game: game.peek() });
    writePlace();
  }

  /** What is typed is asked after a short rest. Chinese and other writing is put together from several keys: until it
   *  is, it `isUnfinished` */
  function type(text: string, isUnfinished = false) {
    typed.value = text;
    if (isUnfinished) {
      return;
    }
    const words = cleanWords(text);
    const next: Question = words ? { kind: "words", words } : NOTHING;
    const before = question.peek();
    // a picture stays for as long as the field is empty
    if (isSame(next, before) || (!words && before.kind !== "words")) {
      return;
    }
    if (isSettled) {
      isSettled = false;
      newPage();
      depth = pageDepth();
    }
    question.value = next;
    writePlace();
    ask({ rest: TYPING_REST_MS, isKept: before.kind === "words" && words !== "" });
  }

  /** Enter: at once, and the next words are another page */
  function send() {
    isSettled = true;
    if (question.peek().kind === "words") {
      ask({ isKept: true });
    }
  }

  /** `isFirst`: the page has only just come for it, so Back does not lead to the page without it */
  function give(file: Blob, isFirst = false) {
    const id = given.add(file, () => {
      const asked = question.peek();
      if (asked.kind === "given" && asked.id === id) {
        ask();
      }
    });
    const next: Question = { kind: "given", id };
    if (isFirst) {
      become(next);
    } else {
      open(next);
    }
  }

  function setFrame(frame: Frame) {
    const asked = question.peek();
    if (asked.kind === "given") {
      given.setFrame(asked.id, frame);
      ask({ rest: FRAME_REST_MS, isKept: true });
    }
  }

  function pickGame(id: string) {
    game.value = id;
    writePlace();
    ask({ isKept: true });
  }

  /** whether the page shows what the address and the entry say: Back also closes the menu of a phone, for one */
  function isThere() {
    const next = placeNow();
    const isSameQuestion = isSame(next.question, question.peek());
    return isSameQuestion && next.game === game.peek() && pageDepth() === depth;
  }

  /** Back and Forward between the pages of this view */
  function follow({ hasUAVisualTransition }: PopStateEvent) {
    if (isThere()) {
      return;
    }
    const next = placeNow();
    const direction = pageDepth() < depth ? "back" : "forward";
    depth = pageDepth();
    isSettled = true;
    if (isSame(next.question, question.peek()) || hasUAVisualTransition) {
      show(next);
      toWhereItWas();
    } else {
      slideTo(direction, () => show(next), scrollBack);
    }
  }

  const picture = computed(() => {
    const asked = question.value;
    return asked.kind === "given" ? given.get(asked.id) : undefined;
  });
  const found = computed(() => answers.answer.value.found);
  /** the file that a given picture is, when the best one is that much like it */
  const same = computed(() => {
    const best = found.value.at(0);
    return question.value.kind === "given" && isSameFile(best) ? best : undefined;
  });
  /** what is known about the picture of ours that was asked about */
  const asked = computed(() => {
    const { value } = question;
    return value.kind === "like"
      ? found.value.find((one) => isAt(one, value.like) || isSameFile(one))
      : undefined;
  });
  /** the others */
  const alike = computed(() => {
    const itself = same.value ?? asked.value;
    return itself ? found.value.filter((one) => one !== itself) : found.value;
  });

  return {
    question,
    game,
    typed,
    status: computed(() => answers.answer.value.status),
    /** the given picture; none when it is not kept any more */
    picture,
    frame: computed(() => picture.value?.frame ?? WHOLE),
    same,
    asked,
    alike,
    examples: createExamples(examples, library, ended),
    /** the address of another question, for a link */
    linkTo: (next: Question) => writeAddress({ question: next, game: game.value }, folderGame),
    again: () => ask(),
    open,
    type,
    send,
    give,
    setFrame,
    pickGame,
    follow,
    show: () => {
      depth = pageDepth();
      show(placeNow());
    },
  };
}

const wordsOf = (question: Question) => (question.kind === "words" ? question.words : "");

const isSameFile = (picture?: FoundPicture) => (picture?.match ?? 0) >= SAME_FILE;

/** whether it is the picture at that place ("lol/latest/game/x.png"), of whichever version */
const isAt = (picture: FoundPicture, like: string) =>
  placesOf(picture).some((place) => isPlace(place, like));
