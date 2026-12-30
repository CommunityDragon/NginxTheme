// How large a picture is, from its first bytes: a PNG says it at the start, a JPEG in one of its segments. The
// pictures of a map are sorted by it before the first one is unpacked.
import { FormatError } from "../../lib/scene/bytes.ts";

/** what the files start with */
const START_OF_PNG = 0x89504e47;
const START_OF_JPEG = 0xffd8;
/** where a PNG has its width */
const WIDTH_OF_PNG = 16;
/** the segments with the size are C0 to CF, but these are something else */
const NO_FRAME = new Set([0xc4, 0xc8, 0xcc]);

/** its width and height */
export function pictureSize(bytes: Uint8Array): [number, number] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0) === START_OF_PNG) {
    return [view.getUint32(WIDTH_OF_PNG), view.getUint32(WIDTH_OF_PNG + 4)];
  }
  if (view.getUint16(0) !== START_OF_JPEG) {
    throw new FormatError("a picture that is no PNG and no JPEG");
  }

  for (let at = 2; at + 9 < bytes.length; at += 2 + view.getUint16(at + 2)) {
    const segment = view.getUint8(at + 1);
    if (segment >= 0xc0 && segment <= 0xcf && !NO_FRAME.has(segment)) {
      return [view.getUint16(at + 7), view.getUint16(at + 5)];
    }
  }
  throw new FormatError("a JPEG without a size");
}
