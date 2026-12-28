// The contract between the page and an added extension: the messages that cross their one
// MessagePort, the kit (the plain data an extension draws with) and the limits. Types and numbers
// only. This file exists twice, word for word: in the explorer (sandbox/protocol.ts of its store
// extension) and in the extensions repo (sdk/protocol.ts). A change in one is a change in the other,
// and one that breaks extensions already published needs a new API_VERSION.
//
// Every message is text (JSON), so its size is known before it is read and it can carry nothing but
// data. A file or a picture goes beside it: [text, attachment].

/** the version of everything in this file */
export const API_VERSION = 1;

/** what an extension may send before it is stopped */
export const LIMITS = {
  /** characters in one message (a 1 MB picture as a data URL fits) */
  message: 1_500_000,
  /** messages a second, over time, and in one go */
  messagesPerSecond: 200,
  messagesAtOnce: 500,
  /** kit nodes in one place, and how deep they nest */
  nodes: 3000,
  depth: 16,
  /** characters of everything it stores in this browser */
  storage: 256 * 1024,
  /** bytes of one file it reads, and of all files on one page */
  fileBytes: 20 * 1024 * 1024,
  allFileBytes: 400 * 1024 * 1024,
  /** bytes of one file it gives the visitor */
  downloadBytes: 60 * 1024 * 1024,
  /** pixels of its picture (a canvas) */
  canvasPixels: 16_000_000,
  /** characters of a hook's detail */
  hookDetail: 64 * 1024,
} as const;

/** where an extension can show things: the page's public places (core/ext/tables.ts), and "view",
 *  a page of its own at ?view=ext&id=<id> */
export const PLACES = [
  "side",
  "details.top",
  "view.actions",
  "nav.actions",
  "footer.actions",
  "notice.actions",
  "view",
] as const;

export type PlaceName = (typeof PLACES)[number];

/** what an extension must ask for */
export const PERMISSIONS = ["files", "clipboard", "download"] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** the files an extension may give the visitor, by their ending (nothing that can run) */
export const DOWNLOAD_ENDINGS = ["png", "jpg", "webp", "gif", "json", "csv", "txt", "md"] as const;

// ---- the page, as an extension sees it ----------------------------------------------------------

/** where the page is */
export interface PageRoute {
  /** the game's folder: "lol", "val", …; "" on the home page */
  game: string;
  /** the patch's folder: "lol/latest", "val/16.10"; "" outside one */
  patch: string;
  /** the folder inside the patch, "" or ending in "/" */
  folder: string;
  /** the page's whole path, decoded: "/lol/latest/game/" */
  path: string;
  /** the extension's own page is open (the "view" place) */
  isOwnView: boolean;
}

/** a row of the open folder */
export interface PageFile {
  name: string;
  /** the full address */
  url: string;
  /** bytes, as the list rounds them; 0 for a folder */
  size: number;
  /** when it last changed, ms since 1970; 0 when unknown */
  date: number;
  isFolder: boolean;
}

/** a setting's or a stored value */
export type SettingValue = string | number | boolean;

// ---- the kit ------------------------------------------------------------------------------------

/** the number of a function kept by the extension: the page sends it back when the visitor acts */
export type Handler = number;
export type Tone = "normal" | "muted" | "good" | "warn" | "bad";

/** a choice of a select or of tabs */
export interface Choice {
  value: string;
  text: string;
}

/** one line of a list: plain, a link (href) or a button (onClick) */
export interface ListItem {
  key?: string;
  text: string;
  detail?: string;
  icon?: string;
  image?: string;
  href?: string;
  onClick?: Handler;
}

/** what every kit node may have */
interface Keyed {
  /** tells nodes of one parent apart, so an update keeps each where it was */
  key?: string;
}

export type KitNode = Keyed &
  (
    | { type: "text"; text: string; tone?: Tone; small?: boolean }
    | { type: "heading"; text: string }
    | { type: "link"; text: string; href: string; icon?: string }
    | {
        type: "button";
        text?: string;
        icon?: string;
        /** says what it does when it has no text */
        label?: string;
        primary?: boolean;
        disabled?: boolean;
        /** shows that its work is still going on */
        busy?: boolean;
        onClick: Handler;
      }
    | { type: "icon"; icon: string; label?: string }
    | { type: "badge"; text: string; tone?: Tone }
    | { type: "list"; items: ListItem[]; empty?: string }
    | { type: "facts"; rows: { label: string; value: string }[] }
    | { type: "image"; src: string; alt: string; width?: number; height?: number }
    | { type: "swatches"; colors: { color: string; label?: string }[]; onPick?: Handler }
    | { type: "progress"; label: string; value?: number }
    | {
        type: "input";
        label: string;
        value: string;
        kind?: "text" | "number" | "search";
        placeholder?: string;
        /** more than one: a field of that many lines */
        rows?: number;
        /** on every key */
        onInput?: Handler;
        /** when the visitor leaves the field or presses Enter */
        onChange?: Handler;
      }
    | { type: "select"; label: string; value: string; options: Choice[]; onChange: Handler }
    | { type: "toggle"; label: string; value: boolean; onChange: Handler }
    | { type: "tabs"; label: string; value: string; options: Choice[]; onChange: Handler }
    | { type: "divider" }
    | { type: "code"; text: string }
    | { type: "canvas"; name: string; width: number; height: number; alt: string }
    | { type: "file"; text: string; accept: string[]; icon?: string; onPick: Handler }
    | { type: "row"; children: KitNode[]; between?: boolean }
    | { type: "stack"; children: KitNode[] }
  );

export type KitType = KitNode["type"];

// ---- from the page to the extension -------------------------------------------------------------

export type ToExtension =
  | {
      type: "start";
      api: number;
      id: string;
      /** the page's language, "en" */
      lang: string;
      edition: "global" | "cn";
      /** the places that are on this page */
      places: PlaceName[];
      route: PageRoute;
      selection: PageFile | null;
      settings: Record<string, SettingValue>;
      storage: Record<string, string>;
    }
  /** the open folder's rows, asked for with "listing" */
  | { type: "listing"; rows: PageFile[] }
  | { type: "selection"; file: PageFile | null }
  /** another tab changed what it stores */
  | { type: "store"; key: string; value: string | null }
  /** the visitor used something it drew; a picked file's bytes are the attachment */
  | { type: "event"; handler: Handler; value?: SettingValue; file?: { name: string } }
  | { type: "command"; command: string }
  | { type: "hook"; hook: string; detail?: unknown }
  /** the answer to a call; a read file's bytes are the attachment */
  | { type: "answer"; call: number; error?: string; contentType?: string }
  | { type: "ping" };

// ---- from the extension to the page -------------------------------------------------------------

/** what it asks for and gets an answer to. The last three only as the answer to a click (or to its
 *  command's key), one for each */
export type CallRequest =
  | { what: "readFile"; url: string }
  | { what: "navigate"; url: string }
  | { what: "copy"; text: string }
  /** the file's bytes are the attachment */
  | { what: "download"; name: string };

export type FromExtension =
  /** its code runs, and the first pictures of its places were sent */
  | { type: "ready" }
  /** its code could not start */
  | { type: "failed"; text: string }
  | { type: "pong" }
  | { type: "listing" }
  | { type: "render"; place: PlaceName; tree: unknown }
  /** the picture for a canvas node; the ImageBitmap is the attachment */
  | { type: "draw"; name: string }
  | { type: "toast"; text: string }
  | { type: "setting"; key: string; value: SettingValue }
  | { type: "store"; key: string; value: string | null }
  | { type: "emit"; hook: string; detail?: unknown }
  | { type: "listen"; hook: string }
  | { type: "log"; level: "info" | "error"; text: string }
  | ({ type: "call"; call: number } & CallRequest);
