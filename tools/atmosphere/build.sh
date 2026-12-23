#!/bin/sh
# Renders the four fliers and writes science/atmosphere/fly/*.webp. PY is a Python that has bpy and Pillow.
#   PY=venv/bin/python sh tools/atmosphere/build.sh
set -e; cd "$(dirname "$0")/../.."; T=$(mktemp -d); mkdir -p science/atmosphere/fly
for j in "airliner 520" "station 720" "balloon 240" "satellite 460"; do set -- $j; "$PY" tools/atmosphere/fliers.py "$1" "$T/$1.png" "$2" "${SAMPLES:-96}" > "$T/$1.log" 2>&1; done
"$PY" - "$T" <<'P'
import sys, pathlib
from PIL import Image
for f in sorted(pathlib.Path(sys.argv[1]).glob('*.png')):
    im = Image.open(f).convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()); o = pathlib.Path('science/atmosphere/fly') / (f.stem + '.webp'); im.save(o, quality=84, method=6); print(o, im.size, o.stat().st_size)
P
rm -r "$T"
