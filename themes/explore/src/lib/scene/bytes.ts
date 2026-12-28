// Reads a League file's little-endian values one after another. Everything the viewer shows or saves is
// right-handed, as WebGL and glTF want it, while League's files are left-handed: position() and
// rotation() mirror x as they read, so nothing after the parsers has to know.

/** a file that is not what its name says, or a version this code does not know */
export class FormatError extends Error {}

/** a cursor over a file: each call reads the value at `at` and moves past it */
export class ByteReader {
  readonly view: DataView;
  /** the next byte to read */
  at = 0;

  constructor(buffer: ArrayBuffer) {
    this.view = new DataView(buffer);
  }

  /** moves the cursor: to an offset of the file */
  seek(offset: number) {
    this.at = offset;
  }

  uint8() {
    this.at += 1;
    return this.view.getUint8(this.at - 1);
  }

  uint16() {
    this.at += 2;
    return this.view.getUint16(this.at - 2, true);
  }

  int16() {
    this.at += 2;
    return this.view.getInt16(this.at - 2, true);
  }

  uint32() {
    this.at += 4;
    return this.view.getUint32(this.at - 4, true);
  }

  int32() {
    this.at += 4;
    return this.view.getInt32(this.at - 4, true);
  }

  float32() {
    this.at += 4;
    return this.view.getFloat32(this.at - 4, true);
  }

  /** three floats as they are (a scale, a range) */
  vector() {
    return [this.float32(), this.float32(), this.float32()];
  }

  /** a position, a direction or a translation, mirrored */
  position() {
    const [x, y, z] = this.vector();
    return [-x, y, z];
  }

  /** a quaternion (x, y, z, w), mirrored */
  rotation() {
    const [x, y, z] = this.vector();
    return unit([x, -y, -z, this.float32()]);
  }

  /** text in a field of `size` bytes, up to its first zero */
  text(size: number) {
    const start = this.at;
    this.at += size;
    return this.textAt(start, this.at);
  }

  /** the zero-terminated text at an offset; the cursor stays */
  textAt(start: number, limit = this.view.byteLength) {
    let end = start;
    while (end < limit && this.view.getUint8(end) !== 0) {
      end += 1;
    }
    return new TextDecoder().decode(new Uint8Array(this.view.buffer, start, end - start));
  }
}

/** a quaternion made to have length 1, which some files forget; no turn for one that is all zeros */
export function unit(quaternion: number[]) {
  const size = Math.hypot(...quaternion);
  return size > 0 ? quaternion.map((value) => value / size) : [0, 0, 0, 1];
}
