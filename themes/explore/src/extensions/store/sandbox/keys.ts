// The keys of the added extensions' commands ("n", "mod+shift+k"; mod is Ctrl or Cmd). The page's
// own keys come first (core/ext/host.ts hears them before this does), and a plain key never fires
// while the visitor types.
import type { Session } from "./session";

/** where a plain key is typing */
const TYPING_OR_DIALOG = "input,textarea,select,[contenteditable],dialog,[role=dialog],#searchRoot";

/** runs the command a pressed key belongs to, in the first extension that has it */
export function listenForKeys(signal: AbortSignal, sessions: () => Session[]) {
  document.addEventListener(
    "keydown",
    (event) => {
      const isTyping = (event.target as Element).closest?.(TYPING_OR_DIALOG);
      const hasModifier = event.ctrlKey || event.metaKey;
      if (event.defaultPrevented || event.altKey || event.repeat || (isTyping && !hasModifier)) {
        return;
      }
      const pressed = pressedKeys(event);
      for (const session of sessions()) {
        const command = commandFor(session, pressed);
        if (command !== undefined) {
          event.preventDefault();
          session.runCommand(command);
          return;
        }
      }
    },
    { signal },
  );
}

function pressedKeys(event: KeyboardEvent) {
  const modifier = event.ctrlKey || event.metaKey ? "mod+" : "";
  // Shift makes another sign of most keys ("?"); it is only part of the name beside mod, or of a
  // letter's
  const shift = event.shiftKey && (modifier || /^[a-z]$/i.test(event.key)) ? "shift+" : "";
  return modifier + shift + event.key.toLowerCase();
}

function commandFor({ entry }: Session, pressed: string) {
  return Object.entries(entry.commands).find(([, { keys }]) => keys?.includes(pressed))?.[0];
}
