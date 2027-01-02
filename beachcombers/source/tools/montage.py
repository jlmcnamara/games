"""Puts screenshots side by side so one look covers several. Usage: python3 tools/montage.py out.png a.png b.png ... [--h 720]"""
import sys
from PIL import Image
args = sys.argv[1:]; H = 720
if '--h' in args: i = args.index('--h'); H = int(args[i + 1]); del args[i:i + 2]
out, files = args[0], args[1:]
ims = [Image.open(f).convert('RGB') for f in files]
ims = [im.resize((round(im.width * H / im.height), H), Image.LANCZOS) for im in ims]
W = sum(im.width for im in ims) + 8 * (len(ims) - 1)
m = Image.new('RGB', (W, H), (20, 20, 20)); x = 0
for im in ims: m.paste(im, (x, 0)); x += im.width + 8
m.save(out); print(out, m.size)
