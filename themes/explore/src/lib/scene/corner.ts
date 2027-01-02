// Draws fewer pixels on a canvas that keeps its size. For a canvas of another size a page has to wait until the
// card has drawn all that it was given before, which can be half a second. So the canvas always has room for the
// sharpest picture; a smaller one is drawn into its lower left corner and shown larger from there. The canvas
// needs a box that hides what sticks out.
import { fitCanvas } from "./graphics.ts";

export type Corner = ReturnType<typeof createCorner>;

export function createCorner(canvas: HTMLCanvasElement) {
  /** the part of the canvas that is drawn */
  let wide = 0;
  let high = 0;
  canvas.style.transformOrigin = "0 100%";

  return {
    wide: () => wide,
    high: () => high,
    /** Makes the picture so many pixels large for a CSS pixel; it is never going to be more than `most`. Says
     *  whether that is another size now: then it has to be drawn */
    resize(density: number, most: number) {
      const [lastWide, lastHigh, lastCanvas] = [wide, high, canvas.width * canvas.height];
      fitCanvas(canvas, most);
      const { width, height } = canvas;
      wide = Math.max(2, Math.round((width * density) / most));
      high = Math.max(2, Math.round((height * density) / most));

      const isNew = wide !== lastWide || high !== lastHigh || width * height !== lastCanvas;
      if (isNew) {
        // the last pixel stays out of sight: it would be mixed with what is beside it
        const isWhole = wide === width && high === height;
        const scale = `scale(${width / (wide - 1)}, ${height / (high - 1)})`;
        canvas.style.transform = isWhole ? "" : scale;
      }
      return isNew;
    },
  };
}
