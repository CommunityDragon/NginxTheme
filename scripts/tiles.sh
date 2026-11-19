#!/usr/bin/env sh
# The home page game tiles are crops of the same art each game's pages use, so they never drift
# apart: re-run this after changing hero.webp (League) or art-<game>.webp.
#   tile <game> <source art> <focal x 0..1> <focal y 0..1> [zoom]
set -eu
cd "$(dirname "$0")/../src/assets/img"
tile() { # name source fx fy [zoom: share of the widest 16:9 frame kept, default 1]
  z=${5:-1}
  magick "$2" \
    -crop "%[fx:round(min(w,h*16/9)*$z)]x%[fx:round(min(w,h*16/9)*$z*9/16)]+%[fx:round((w-min(w,h*16/9)*$z)*$3)]+%[fx:round((h-min(w,h*16/9)*$z*9/16)*$4)]" \
    +repage -resize 480x270 -strip -quality 80 "tile-$1.webp"
  echo "tile-$1.webp <- $2 ($(magick identify -format '%wx%h' "tile-$1.webp"))"
}
tile lol hero.webp 0.6 0.45
tile tft art-tft.webp 0.5 0.3
tile val art-val.webp 0.82 0.12 0.5
tile lor art-lor.webp 0.5 0.3
