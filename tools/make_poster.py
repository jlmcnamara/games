"""Makes the two poster images the launcher needs from one screenshot.

Usage (from the repo root):
  python3 tools/make_poster.py <slug> <screenshot.png> [--crop x0,y0,x1,y1] [--focus 0.5,0.5]

Writes posters/<slug>.webp (640x360, the tile) and posters/<slug>-wide.webp
(1280x720, the big backdrop). Pick a frame with no menus or buttons on it.
--crop cuts a box out of the screenshot first; --focus says which part to keep
when the picture is cropped to 16:9 (0,0 is top left, 1,1 is bottom right).
Needs Pillow:  python3 -m pip install pillow
"""
import argparse
import os
import sys

from PIL import Image, ImageOps


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('slug')
    ap.add_argument('image')
    ap.add_argument('--crop')
    ap.add_argument('--focus', default='0.5,0.5')
    a = ap.parse_args()
    im = Image.open(a.image).convert('RGB')
    if a.crop:
        box = tuple(int(v) for v in a.crop.split(','))
        im = im.crop(box)
    fx, fy = (float(v) for v in a.focus.split(','))
    if im.width < 1280 or im.height < 720:
        print('note: source is smaller than 1280x720, the backdrop will look soft', file=sys.stderr)
    os.makedirs('posters', exist_ok=True)
    wide = ImageOps.fit(im, (1280, 720), Image.LANCZOS, centering=(fx, fy))
    wide.save(f'posters/{a.slug}-wide.webp', 'WEBP', quality=76, method=6)
    tile = ImageOps.fit(im, (640, 360), Image.LANCZOS, centering=(fx, fy))
    tile.save(f'posters/{a.slug}.webp', 'WEBP', quality=80, method=6)
    print(f'wrote posters/{a.slug}.webp and posters/{a.slug}-wide.webp')


if __name__ == '__main__':
    main()
