// What the tests of the .glb writers share: a picture, a look inside the file, and Khronos's validator.
import assert from "node:assert/strict";
import { validateBytes } from "gltf-validator";

/** a picture of one pixel */
export const PIXEL = new Uint8Array(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
);

/** the JSON inside a .glb */
export function jsonOf(bytes: Uint8Array) {
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + size)));
}

/** a file as the browser would save it */
export const bytesOf = async (file: Blob) => new Uint8Array(await file.arrayBuffer());

export async function assertValid(bytes: Uint8Array) {
  const { issues, info } = await validateBytes(bytes);
  assert.equal(issues.numErrors + issues.numWarnings, 0, JSON.stringify(issues.messages, null, 2));
  return info;
}
