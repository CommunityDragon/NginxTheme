// CRC-32, the checksum that zip files and PNG files have.

/** what each byte does to it */
const OF_BYTE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  }
  return value;
});

export function checksum(bytes: Uint8Array) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value = (value >>> 8) ^ OF_BYTE[(value ^ byte) & 0xff];
  }
  return (value ^ 0xffffffff) >>> 0;
}
