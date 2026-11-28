// Byte classes and decoding, shared by the builder and the queries.

/** 1 for the bytes tokens are made of: 0-9 and a-z. */
export const alnum = new Uint8Array(256)
for (let c = 48; c < 58; c++) alnum[c] = 1
for (let c = 97; c < 123; c++) alnum[c] = 1

export const latin1 = new TextDecoder('latin1')
