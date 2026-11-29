// Text decoding, shared by the index builder (build.ts) and the string interner (intern.ts).
// files.exported.txt is handled as raw bytes and decoded as Latin-1, so one byte is always one
// character and byte offsets in the builder equal string offsets in the queries.

/** Decodes bytes one to one into characters, so string offsets match byte offsets. */
export const latin1Decoder = new TextDecoder("latin1");
