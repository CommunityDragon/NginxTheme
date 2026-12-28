// Reads what an added extension sent. Nothing from it is trusted: a message is text within the size
// limit (or [text, attachment]), JSON, one of the known ones, and every field has the right type.
// Anything else breaks the rules and stops the extension. Pure: no page, no DOM.
import {
  type CallRequest,
  type FromExtension,
  LIMITS,
  PLACES,
  type PlaceName,
  type SettingValue,
} from "./protocol.ts";

/** why an extension was stopped */
export type StopReason = "size" | "shape" | "flood" | "hang" | "start" | "failed" | "blocked";

/** thrown for a message that breaks the rules */
export class BrokenRule extends Error {
  readonly reason: StopReason;
  constructor(reason: StopReason, detail: string) {
    super(detail);
    this.reason = reason;
  }
}

/** a message that was read, with what came beside it */
export interface Received {
  message: FromExtension;
  attachment?: unknown;
}

type FieldCheck = (value: unknown) => boolean;

const isText =
  (most: number): FieldCheck =>
  (value) =>
    typeof value === "string" && value.length <= most;

const isPlace: FieldCheck = (value) => PLACES.includes(value as PlaceName);
const isLevel: FieldCheck = (value) => value === "info" || value === "error";
const isCallNumber: FieldCheck = (value) => Number.isSafeInteger(value);
const isStored: FieldCheck = (value) => value === null || isText(LIMITS.storage)(value);
const isAnything: FieldCheck = () => true;

/** a setting's value: short text, a number or yes / no */
export const isSettingValue = (value: unknown): value is SettingValue =>
  typeof value === "boolean" || Number.isFinite(value) || isText(2000)(value);

const isHook = isText(120);
const isStorageKey = isText(500);

/** each message's fields; any other field is ignored */
const MESSAGES: Record<Exclude<FromExtension["type"], "call">, Record<string, FieldCheck>> = {
  ready: {},
  failed: { text: isText(4000) },
  pong: {},
  listing: {},
  render: { place: isPlace, tree: isAnything },
  draw: { name: isText(80) },
  toast: { text: isText(300) },
  setting: { key: isText(80), value: isSettingValue },
  store: { key: isStorageKey, value: isStored },
  emit: { hook: isHook, detail: isAnything },
  listen: { hook: isHook },
  log: { level: isLevel, text: isText(20_000) },
};

const CALLS: Record<CallRequest["what"], Record<string, FieldCheck>> = {
  readFile: { url: isText(2000) },
  navigate: { url: isText(2000) },
  copy: { text: isText(LIMITS.message) },
  download: { name: isText(200) },
};

/** reads one message; throws BrokenRule when it is not one */
export function readMessage(data: unknown): Received {
  const [text, attachment] = unpack(data);
  if (text.length > LIMITS.message) {
    throw new BrokenRule("size", `a message of ${text.length} characters`);
  }

  const message = parseJson(text);
  const fields = fieldsOf(message);
  for (const [name, check] of Object.entries(fields)) {
    if (!check(message[name])) {
      throw new BrokenRule("shape", `${message.type}: ${name} is not what it must be`);
    }
  }
  return { message: message as unknown as FromExtension, attachment };
}

/** the text and what came beside it */
function unpack(data: unknown): [text: string, attachment?: unknown] {
  if (typeof data === "string") {
    return [data];
  }
  if (Array.isArray(data) && data.length === 2 && typeof data[0] === "string") {
    return [data[0], data[1]];
  }
  throw new BrokenRule("shape", "a message that is not text");
}

function parseJson(text: string): Record<string, unknown> {
  try {
    const value = JSON.parse(text);
    if (typeof value === "object" && value !== null) {
      return value;
    }
  } catch {}
  throw new BrokenRule("shape", "a message that is not JSON");
}

function fieldsOf(message: Record<string, unknown>): Record<string, FieldCheck> {
  const { type, what } = message;
  if (type === "call" && typeof what === "string" && Object.hasOwn(CALLS, what)) {
    return { call: isCallNumber, ...CALLS[what as CallRequest["what"]] };
  }
  if (typeof type === "string" && Object.hasOwn(MESSAGES, type)) {
    return MESSAGES[type as keyof typeof MESSAGES];
  }
  throw new BrokenRule("shape", `no message ${String(type).slice(0, 40)}`);
}
