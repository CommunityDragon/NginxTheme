// Types for the listing's table rows, as fancyindex writes them, and for the keys raw sorts them
// by. Types only: nothing here exists at runtime.

/** A name cell of a listing row. Its first child is always the link to the file or folder. */
export type Cell = HTMLTableCellElement & { firstChild: HTMLAnchorElement };

/**
 * A listing row as fancyindex writes it: a table row whose cells are [name, size, modified], with
 * the link inside the first (name) cell.
 */
export type Row = Omit<HTMLTableRowElement, "cells"> & { cells: HTMLCollectionOf<Cell> };

/**
 * The values raw sorts a row by, in this order: 1 for a folder or 0 for a file, the name, the
 * size in bytes, and the modified time in epoch milliseconds (0 when the row has no time).
 */
export type Key = [number, string, number, number];

/** The listing's two views. */
export type ListingView = "list" | "grid";

/** A sort column, as fancyindex names it in the URL (?C=): name, size or modified. */
export type SortColumn = "N" | "S" | "M";

/** A sort order, as fancyindex names it in the URL (?O=): ascending or descending. */
export type SortOrder = "A" | "D";
