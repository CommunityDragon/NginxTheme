// The shell: the two files nginx wraps around a listing (nginx-before.html, nginx-after.html), the
// names the vhost reads them by (header.html, footer.html), and the standalone home.html and 404.html.
import { expand, type G } from "../games";
import { BASE, readSrc, squash } from "./common";

/** the shell sources, relative to src/ */
export const SHELL_FILES = [
  "shell/before.html",
  "shell/after.html",
  "shell/nf.html",
  "shell/sprite.svg",
];

export function emitShell(
  ctx: {
    emitFile(f: { type: "asset"; fileName: string; source: string }): unknown;
  },
  o: {
    gs: G[];
    /** image name -> URL (theme/assets.ts) */
    img: Record<string, string>;
    /** the inline boot script (theme/boot.ts) */
    bootJs: string;
    /** the core entry chunk and its stylesheet, as file names under dist/ */
    coreFile: string;
    cssFile: string;
  },
) {
  const { gs, img, bootJs, coreFile, cssFile } = o;
  const sprite = squash(readSrc("shell/sprite.svg"));
  const nf = squash(readSrc("shell/nf.html"));
  const fill = (html: string, nfHtml = "") =>
    squash(expand(html, gs))
      .replace("%NF%", () => nfHtml)
      .replace("%BOOT%", () => bootJs)
      .replace("%SPRITE%", () => sprite)
      .replaceAll("%CSS%", BASE + cssFile)
      .replaceAll("%CORE%", BASE + coreFile)
      .replace(/%img:([\w-]+)%/g, (_m, k: string) => {
        if (!img[k]) throw new Error(`unknown image ${k}`);
        return img[k];
      });
  const beforeSrc = readSrc("shell/before.html");
  const before = fill(beforeSrc);
  if (!/<h1 id="?path"?[^>]*>$/.test(before))
    throw new Error("nginx-before.html must end with the open <h1 id=path>");
  ctx.emitFile({
    type: "asset",
    fileName: "nginx-before.html",
    source: before,
  });
  const after = fill(readSrc("shell/after.html"));
  ctx.emitFile({
    type: "asset",
    fileName: "nginx-after.html",
    source: after,
  });
  // the explore vhost's fancyindex_header / fancyindex_footer read these names; same bytes
  ctx.emitFile({ type: "asset", fileName: "header.html", source: before });
  ctx.emitFile({ type: "asset", fileName: "footer.html", source: after });
  // standalone pages for nginx: the shell with an empty listing. home.html is served for /
  // (no folder index there); 404.html is the error_page for every missing URL, and only it
  // carries shell/nf.html and the CD404 flag the boot script reads.
  // On both the hero title is the page heading (<h1 id=heroH1>) and the empty listing heading
  // becomes a <div>; folder pages keep <h1 id=path> as their one heading (src/core/seo.ts).
  const page = (html: string, t: string, head: string) =>
    html
      .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
      .replace(/(<meta property=og:title content=)"[^"]*"/, `$1"${t}"`)
      .replace("</head>", `${head}</head>`)
      .replace(
        /<div id=heroH1 ([^>]*>[\s\S]*?)<\/div><p id=heroP/,
        "<h1 id=heroH1 $1</h1><p id=heroP",
      )
      .replace(/<h1 (id="?path"?[^>]*)>$/, "<div $1>");
  const ORIGIN = "https://explore.communitydragon.org";
  const ld = JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "CommunityDragon",
      alternateName: ["CDragon", "Community Dragon"],
      url: `${ORIGIN}/`,
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "CommunityDragon",
      url: `${ORIGIN}/`,
      logo: ORIGIN + img.touch,
      sameAs: [
        "https://github.com/communitydragon",
        "https://discord.gg/rZQwuek",
        "https://www.patreon.com/communitydragon",
      ],
    },
  ]);
  const home = page(
    before,
    "CommunityDragon - League of Legends, TFT, VALORANT, 2XKO and LoR files",
    `<link rel=canonical href=${ORIGIN}/><meta property=og:url content=${ORIGIN}/><script type=application/ld+json>${ld}</script>`,
  );
  ctx.emitFile({
    type: "asset",
    fileName: "home.html",
    source: `${home}</div>${after}`,
  });
  const nfBefore = page(fill(beforeSrc, nf), "Not found - CommunityDragon", "")
    .replace(
      /<meta name=robots content="[^"]*">/,
      "<meta name=robots content=noindex>",
    )
    .replace("<script>", "<script>window.CD404=1</script><script>");
  ctx.emitFile({
    type: "asset",
    fileName: "404.html",
    source: `${nfBefore}</div>${after}`,
  });
}
