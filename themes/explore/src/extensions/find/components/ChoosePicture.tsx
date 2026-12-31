// A button that lets the visitor choose a picture; a phone offers its photos and its camera.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useRef } from "preact/hooks";

/** ChoosePicture's props */
export interface ChoosePictureProps {
  class: string;
  /** its name, where its text is hidden */
  label?: string;
  onPicture: (file: File) => void;
  children: ComponentChildren;
}

/** the same picture can be chosen twice */
export const ChoosePicture: FunctionComponent<ChoosePictureProps> = (props) => {
  const { class: className, label, onPicture, children } = props;
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        class={className}
        aria-label={label}
        onClick={() => input.current?.click()}
      >
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const [file] = e.currentTarget.files ?? [];
          e.currentTarget.value = "";
          if (file) {
            onPicture(file);
          }
        }}
      />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ChoosePicture.displayName = "ChoosePicture";
}
