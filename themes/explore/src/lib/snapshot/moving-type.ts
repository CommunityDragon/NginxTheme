// The kind of file that a moving picture comes as.

/** Safari writes no WebP, and gives a PNG to who asks for one */
export function movingType(): "WebP" | "PNG" {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  return canvas.toDataURL("image/webp").startsWith("data:image/webp") ? "WebP" : "PNG";
}
