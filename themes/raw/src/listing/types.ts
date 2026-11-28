// The listing's rows as fancyindex writes them, and the keys raw sorts them by. Types only.

/** a row's name cell: its first child is the link */
export type Cell = HTMLTableCellElement & { firstChild: HTMLAnchorElement }
/** a listing row as fancyindex writes it: each name cell holds the link */
export type Row = Omit<HTMLTableRowElement, 'cells'> & { cells: HTMLCollectionOf<Cell> }
/** raw's sort keys for a row: [folder, name, bytes, time] */
export type Key = [number, string, number, number]
