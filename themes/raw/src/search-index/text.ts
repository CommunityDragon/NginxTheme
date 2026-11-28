// Byte classes and text decoding, shared by the index builder (build.ts) and the queries.
// files.exported.txt is handled as raw bytes and decoded as Latin-1, so one byte is always one
// character and byte offsets in the builder equal string offsets in the queries.

/** A lookup table by byte value: 1 for the bytes tokens are made of (0-9 and a-z), 0 otherwise. */
export const isTokenByte = new Uint8Array(256)
for (let byte = 48; byte < 58; byte++) isTokenByte[byte] = 1 // '0' .. '9'
for (let byte = 97; byte < 123; byte++) isTokenByte[byte] = 1 // 'a' .. 'z'

/** Decodes bytes one to one into characters, so string offsets match byte offsets. */
export const latin1Decoder = new TextDecoder('latin1')
