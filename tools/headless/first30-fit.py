# The pictures of first30.mjs made 960 px wide (they are taken at the page's own size, 1280×720), in place.
#   python3 tools/headless/first30-fit.py <folder>
import sys, glob
from PIL import Image
n = 0
for f in sorted(glob.glob(sys.argv[1] + '/*.jpg')):
    im = Image.open(f)
    if im.width > 960 and not f.split('/')[-1].startswith('sheet'):
        im.resize((960, round(im.height * 960 / im.width)), Image.LANCZOS).save(f, quality=82)
        n += 1
print(n, 'pictures fitted')
