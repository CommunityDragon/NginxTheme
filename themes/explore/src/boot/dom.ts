// The document and the helpers every boot module shares.
import { escapeHtml } from "../lib/html";

export { escapeHtml };
/** the document, short for the many lookups below */
export const doc = document;
/** the <html> element: its classes and lang are boot's main output */
export const html = doc.documentElement;

/** localStorage.getItem that never throws (storage off or blocked): null then */
export const getStored = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** localStorage.setItem, or removeItem for null; never throws */
export const setStored = (key: string, value: string | null) => {
  const isCleared = value === null || value === undefined;
  try {
    if (isCleared) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {}
};

/** the element with this id, typed as present: boot only asks for the shell's own elements */
export const $ = (id: string) => doc.getElementById(id) as HTMLElement;

// iOS Safari ignores user-scalable=no; turning down its own pinch gesture is what stops the zoom.
for (const gesture of ["gesturestart", "gesturechange", "gestureend"]) {
  doc.addEventListener(gesture, (e) => e.preventDefault(), { passive: false });
}
