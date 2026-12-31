// The hook for a picture that is pasted or dropped on the palette: the page that finds pictures gets it.
import { useState } from "preact/hooks";
import { hasFiles, pastedPicture, pictureIn } from "../../../lib/given-file";
import { session } from "./session";

/** `onPicture` runs once the palette is gone, when the page can scroll again */
export function usePicture(onPicture: ((picture: File) => void) | undefined, onClose: () => void) {
  const [isDragged, setDragged] = useState(false);

  function handOver(event: Event, picture: File | undefined) {
    if (!picture || !onPicture) {
      return;
    }
    event.preventDefault();
    // the page under the palette may take pictures too
    event.stopPropagation();
    session.afterClose = () => onPicture(picture);
    onClose();
  }

  return {
    isDragged,
    onPaste: (event: ClipboardEvent) => handOver(event, pastedPicture(event)),
    onDragOver: (event: DragEvent) => {
      if (onPicture && hasFiles(event.dataTransfer)) {
        event.preventDefault();
        event.stopPropagation();
        setDragged(true);
      }
    },
    onDragLeave: (event: DragEvent) => {
      const palette = event.currentTarget as Element;
      setDragged(palette.contains(event.relatedTarget as Node | null));
    },
    onDrop: (event: DragEvent) => {
      setDragged(false);
      handOver(event, pictureIn(event.dataTransfer));
    },
  };
}
