// Gives the visitor a file that the page has made.

/** the browser reads it after the click, and then its memory is given back */
const KEPT_MS = 60_000;

export function offerFile(file: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), KEPT_MS);
}

/** What a file is called that shows something: "Spirit Blossom Ahri" and "Dance" are "spirit-blossom-ahri-dance". The
 *  letters of every language stay */
export function nameOfFile(words: (string | undefined)[]) {
  const name = words
    .join(" ")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return name || "model";
}
