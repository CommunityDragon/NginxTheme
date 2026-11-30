#!/usr/bin/env sh
# The TFT, VALORANT and LoR home tiles are crops of the art those games' pages use, so they never
# drift apart: re-run this after changing a game's art.webp (src/extensions/<game>/). The League
# tile (Teemo) is its own art and is not made here.
#   tile <game> <focal x 0..1> <focal y 0..1> [zoom]
set -eu
cd "$(dirname "$0")/../src/extensions"
tile() { # game fx fy [zoom: share of the widest 16:9 frame kept, default 1]
  zoom=${4:-1}
  magick "$1/art.webp" \
    -crop "%[fx:round(min(w,h*16/9)*$zoom)]x%[fx:round(min(w,h*16/9)*$zoom*9/16)]+%[fx:round((w-min(w,h*16/9)*$zoom)*$2)]+%[fx:round((h-min(w,h*16/9)*$zoom*9/16)*$3)]" \
    +repage -resize 480x270 -strip -quality 80 "$1/tile.webp"
  echo "$1/tile.webp <- $1/art.webp ($(magick identify -format '%wx%h' "$1/tile.webp"))"
}
tile tft 0.5 0.3
tile val 0.82 0.12 0.5
tile lor 0.5 0.3
