export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {}
  // no clipboard API (or refused): the old way, then focus goes back where it was
  const a = document.activeElement as HTMLElement | null;
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.readOnly = true;
  ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.append(ta);
  ta.focus({ preventScroll: true });
  ta.select();
  try {
    document.execCommand("copy");
  } catch {}
  ta.remove();
  a?.focus({ preventScroll: true });
}
