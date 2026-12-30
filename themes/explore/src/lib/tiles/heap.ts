// Numbers in the order of their weight, the heaviest first. It has all its room from the start, so that using
// it for every picture leaves nothing behind to clean up.

export type Heap = ReturnType<typeof createHeap>;

export function createHeap(room: number) {
  const items = new Uint32Array(room);
  const weights = new Float32Array(room);
  let count = 0;

  function put(place: number, item: number, weight: number) {
    items[place] = item;
    weights[place] = weight;
  }

  return {
    clear() {
      count = 0;
    },
    count: () => count,
    /** how much the heaviest weighs */
    heaviest: () => weights[0],
    push(item: number, weight: number) {
      let place = count;
      count += 1;
      while (place > 0) {
        const above = (place - 1) >> 1;
        if (weights[above] >= weight) {
          break;
        }
        put(place, items[above], weights[above]);
        place = above;
      }
      put(place, item, weight);
    },
    /** takes the heaviest away; there has to be one */
    pop() {
      const first = items[0];
      count -= 1;
      const item = items[count];
      const weight = weights[count];
      let place = 0;
      for (let below = 1; below < count; below = place * 2 + 1) {
        const heavier =
          below + 1 < count && weights[below + 1] > weights[below] ? below + 1 : below;
        if (weights[heavier] <= weight) {
          break;
        }
        put(place, items[heavier], weights[heavier]);
        place = heavier;
      }
      put(place, item, weight);
      return first;
    },
  };
}
