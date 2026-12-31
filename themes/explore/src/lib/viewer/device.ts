// What kind of machine a 3D view is on, as far as the page can tell before there is a graphics card to ask.

/** a frame on somebody else's page that is narrower than this, in CSS pixels, gets no more than a phone */
const SMALL_FRAME = 640;

/** a page may have several frames of ours, which share the machine */
const isSmallFrame = () => window.CD.isEmbedded === true && innerWidth < SMALL_FRAME;

/** a machine that one touches, or that has to be treated like one */
export const isLikePhone = () => matchMedia("(pointer: coarse)").matches || isSmallFrame();

/** the same for a small screen only, whose graphics card shares the memory of everything else */
export const isLikeSmallPhone = () =>
  matchMedia("(pointer: coarse) and (max-width: 860px)").matches || isSmallFrame();
