import { $ } from "./dom";

let tt: ReturnType<typeof setTimeout> | number = 0;
export const toast = (msg: string, ms = 1800) => {
  const el = $("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("on");
  clearTimeout(tt);
  tt = setTimeout(() => el.classList.remove("on"), ms);
};
