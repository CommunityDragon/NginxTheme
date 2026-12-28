// The line to one added extension: its hidden frame gets one end of a MessageChannel, once, and
// hands it to the worker its code runs in. The page never listens to window messages, so no other
// frame can speak for an extension. The line is cut, for good, when the extension breaks a rule:
// too much, too large, not a message at all, or no sign of life.
import { BrokenRule, type Received, readMessage, type StopReason } from "./check-message";
import { LIMITS, type ToExtension } from "./protocol";

export interface Connection {
  send(message: ToExtension, attachment?: ArrayBuffer): void;
  /** cuts the line; nothing arrives after it */
  close(): void;
}

export interface ConnectionOptions {
  onMessage: (received: Received) => void;
  /** it broke a rule; the line is cut already */
  onBroken: (reason: StopReason, detail: string) => void;
}

/** how often it is asked for a sign of life, and how long it may take to give one */
const PING_EVERY_MS = 3000;
const PING_ANSWER_MS = 6000;
/** how long its code may take to load and start */
const START_MS = 20_000;
/** the page itself may have been busy: an answer that is waiting in line still counts */
const WAITING_IN_LINE_MS = 500;

/** connects to the frame, which has just loaded */
export function connect(frame: HTMLIFrameElement, options: ConnectionOptions): Connection {
  const { port1: port, port2: theirs } = new MessageChannel();
  const takeTurn = turns();
  let isOpen = true;
  let hasStarted = false;
  let life: ReturnType<typeof setTimeout> | undefined;

  const close = () => {
    isOpen = false;
    clearTimeout(life);
    port.onmessage = null;
    port.close();
  };
  const cut = (reason: StopReason, detail: string) => {
    if (isOpen) {
      close();
      options.onBroken(reason, detail);
    }
  };

  port.onmessage = ({ data }) => {
    if (!isOpen) {
      return;
    }
    if (!takeTurn()) {
      cut("flood", `more than ${LIMITS.messagesPerSecond} messages a second`);
      return;
    }
    try {
      const received = readMessage(data);
      if (received.message.type === "pong") {
        signOfLife();
      } else {
        startedBy(received.message.type);
        options.onMessage(received);
      }
    } catch (error) {
      if (!(error instanceof BrokenRule)) {
        throw error;
      }
      cut(error.reason, error.message);
    }
  };

  // its origin is opaque, so there is none to name; the port itself is what it can speak through
  frame.contentWindow?.postMessage("port", "*", [theirs]);
  expect(START_MS, "start", "its code did not start");

  /** cuts the line unless something calls expect() again before the time is up */
  function expect(ms: number, reason: StopReason, detail: string) {
    clearTimeout(life);
    life = setTimeout(() => {
      life = setTimeout(() => cut(reason, detail), WAITING_IN_LINE_MS);
    }, ms);
  }

  function startedBy(type: string) {
    if (type === "ready" && !hasStarted) {
      hasStarted = true;
      signOfLife();
    }
  }

  /** it answered: asks again in a while */
  function signOfLife() {
    clearTimeout(life);
    life = setTimeout(askForLife, PING_EVERY_MS);
  }

  function askForLife() {
    if (document.hidden) {
      life = setTimeout(askForLife, PING_EVERY_MS);
      return;
    }
    send({ type: "ping" });
    expect(PING_ANSWER_MS, "hang", "it stopped answering");
  }

  function send(message: ToExtension, attachment?: ArrayBuffer) {
    if (!isOpen) {
      return;
    }
    if (attachment) {
      port.postMessage([JSON.stringify(message), attachment], [attachment]);
    } else {
      port.postMessage(JSON.stringify(message));
    }
  }

  return { send, close };
}

/** whether one more message may come now: a pail of messagesAtOnce that fills up again at
 *  messagesPerSecond, so a page that was busy for a moment does not blame the extension */
function turns() {
  let left: number = LIMITS.messagesAtOnce;
  let last = performance.now();
  return () => {
    const now = performance.now();
    const refill = ((now - last) / 1000) * LIMITS.messagesPerSecond;
    left = Math.min(LIMITS.messagesAtOnce, left + refill) - 1;
    last = now;
    return left >= 0;
  };
}
