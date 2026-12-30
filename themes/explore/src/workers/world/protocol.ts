// What is measured of a map where one can stand and walk. The program that makes the tiles of a map uses it.

/** the floors of a map, over squares, and what is in the way of the eye, in cubes */
export interface Levels {
  low: number[];
  /** the side of a square, and how many there are along x and z */
  cell: number;
  squares: number[];
  /** the first floor of each square, counted from 1, and for each floor the next one of its square */
  first: Uint32Array;
  heights: Float32Array;
  nexts: Uint32Array;
  /** the side of a cube, and how many there are along x and z; 64 lie on each other */
  cube: number;
  piles: number[];
  /** a bit for each cube: the lower half of a pile, then the upper one */
  filled: Uint32Array;
}
