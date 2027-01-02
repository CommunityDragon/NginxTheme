// A picture that is pasted or dropped, wherever on the site, for as long as the page is open.
import { signal } from "@preact/signals";
import { hasFiles, pastedPicture, pictureIn } from "../../../lib/given-file.ts";

interface IncomingOptions {
  onPicture: (file: File) => void;
  /** aborted when the page is over */
  ended: AbortSignal;
}

/** says whether one is dragged over the page now */
export function watchIncoming({ onPicture, ended }: IncomingOptions) {
  const isDragged = signal(false);
  const options = { signal: ended };

  addEventListener(
    "paste",
    (event) => {
      const file = pastedPicture(event);
      if (file) {
        event.preventDefault();
        onPicture(file);
      }
    },
    options,
  );
  addEventListener(
    "dragover",
    (event) => {
      if (hasFiles(event.dataTransfer)) {
        event.preventDefault();
        isDragged.value = true;
      }
    },
    options,
  );
  addEventListener(
    "dragleave",
    (event) => {
      // it left the window, and not only one thing in it
      isDragged.value = isDragged.peek() && event.relatedTarget !== null;
    },
    options,
  );
  addEventListener(
    "drop",
    (event) => {
      isDragged.value = false;
      // a file that is no picture is taken too: the page says so
      const file = pictureIn(event.dataTransfer) ?? event.dataTransfer?.files[0];
      if (file) {
        event.preventDefault();
        onPicture(file);
      }
    },
    options,
  );
  return isDragged;
}
