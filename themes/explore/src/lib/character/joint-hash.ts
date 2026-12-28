// The number an animation knows a joint by.

/** the ELF hash of the joint's name in small letters */
export function jointHash(name: string): number {
  let hash = 0;
  for (const letter of name.toLowerCase()) {
    hash = (hash << 4) + letter.charCodeAt(0);
    const top = hash & 0xf0000000;
    hash = (hash ^ (top >>> 24)) & ~top;
  }
  return hash >>> 0;
}
