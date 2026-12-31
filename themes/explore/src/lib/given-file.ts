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
