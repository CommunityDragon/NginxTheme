// Small pieces the root blocks share

export const Ic = ({ n, c = "i" }: { n: string; c?: string }) => (
  <svg class={c} aria-hidden="true">
    <use href={`#i-${n}`} />
  </svg>
);

/* before a first digest (nothing cached): the blocks as they will be, with bars (.skl) where its
   values go, so the page keeps its shape and what arrives fades in over them (land.css, A2-n7) */
export const Bar = () => <span class="skl" />;
export const bars = (n: number, el: (i: number) => preact.JSX.Element) =>
  Array.from({ length: n }, (_, i) => el(i));

/** a file opens in its folder with the details panel on it; a folder opens itself */
export const open = (p: string) => {
  const i = p.lastIndexOf("/") + 1;
  return p.endsWith("/") ? p : `${p.slice(0, i)}#f=${p.slice(i)}`;
};
