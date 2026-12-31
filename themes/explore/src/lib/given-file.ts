// A picture that comes with a paste or a drop.

const isPicture = ({ type }: File) => type.startsWith("image/");

/** the first picture in it; a file that says nothing of its kind counts when there is none */
export function pictureIn(transfer: DataTransfer | null) {
  const files = [...(transfer?.files ?? [])];
  return files.find(isPicture) ?? files.find(({ type }) => type === "");
}

/** while something is dragged, the browser only says whether there are files */
export const hasFiles = (transfer: DataTransfer | null) =>
  transfer?.types.includes("Files") === true;

/** The picture in a paste. A copied table or text can come with a picture of itself: in a field, the text is meant.
 *  The name of a copied file is no such text */
export function pastedPicture({ clipboardData, target }: ClipboardEvent) {
  const file = pictureIn(clipboardData);
  const text = clipboardData?.getData("text/plain").trim() ?? "";
  const isTextMeant = target instanceof HTMLInputElement && text !== "";
  return file && isTextMeant && !text.endsWith(file.name) ? undefined : file;
}
