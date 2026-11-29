// The document and the helpers every boot module shares.
import { esc } from "../lib/html";

export { esc };
export const d = document;
export const h = d.documentElement;
export const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
export const set = (k: string, v: string | null) => {
  try {
    v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  } catch {}
};
export const $ = (id: string) => d.getElementById(id) as HTMLElement;

// iOS Safari ignores user-scalable=no; turning down its own pinch gesture is what stops the zoom.
for (const t of ["gesturestart", "gesturechange", "gestureend"])
  d.addEventListener(t, (e) => e.preventDefault(), { passive: false });
