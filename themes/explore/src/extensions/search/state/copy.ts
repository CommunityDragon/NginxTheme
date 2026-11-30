// Copying a link to the clipboard.

/** copies text to the clipboard (the old execCommand way where the API is missing or refused) */
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {}
  // no clipboard API (or refused): the old way, then focus goes back where it was
  const focused = document.activeElement as HTMLElement | null;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.readOnly = true;
  textarea.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.append(textarea);
  textarea.focus({ preventScroll: true });
  textarea.select();
  try {
    document.execCommand("copy");
  } catch {}
  textarea.remove();
  focused?.focus({ preventScroll: true });
}
