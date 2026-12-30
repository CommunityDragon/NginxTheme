// What the page and the worker that looks for effects in a character's files say to each other: one question, and its
// answer.
export interface DefinitionsRequest {
  /** where the character's files are, as a whole address */
  folder: string;
  /** the names of the objects a skin asks for */
  wanted: string[];
}

export type DefinitionsReply = [name: string, text: string][];
