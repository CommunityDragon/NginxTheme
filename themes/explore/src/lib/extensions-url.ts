// The address of the Extensions page (src/extensions/store), for the pages that link to it.

/** the Extensions page, over the one that is there; "" when the visitor turned it off */
export const extensionsUrl = () => (window.CD.disabledExtensions.store ? "" : "?view=extensions");
