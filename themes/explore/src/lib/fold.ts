// Texts as a filter compares them.

/** "Kai'Sa" is found as kaisa too, and with the curved one that phones write */
const APOSTROPHES = /['’‘ʼ`´]/g;

/** without accents, apostrophes and capitals */
export const folded = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(APOSTROPHES, "")
    .toLowerCase();
