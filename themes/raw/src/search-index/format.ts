// The version number of the stored index layout (the Built interface in shared/index-format.ts).
// The worker saves it next to every index it stores in IndexedDB, and rebuilds an index that was
// stored with another version. Raise it whenever the builder's output changes shape or meaning.

/** The current version of the stored index layout; stored as `Built.v` and in the worker's meta. */
export const FORMAT = 3
