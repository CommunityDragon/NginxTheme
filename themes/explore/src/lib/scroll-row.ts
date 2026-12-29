// A row of names that scrolls sideways on a phone, where there can be more than fit.

/** scrolls the row so that one of its names is in the middle */
export function toMiddle(row: HTMLElement, name: HTMLElement) {
  row.scrollLeft = name.offsetLeft - row.offsetLeft + name.offsetWidth / 2 - row.clientWidth / 2;
}

/** whether all of a name can be seen without scrolling */
export function isInRow(row: HTMLElement, name: HTMLElement) {
  const left = name.offsetLeft - row.offsetLeft;
  return left >= row.scrollLeft && left + name.offsetWidth <= row.scrollLeft + row.clientWidth;
}
