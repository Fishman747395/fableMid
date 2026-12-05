# The owner's standing rule: every change that can be seen is reported with a pair like this one (CLAUDE.md, «Report»).
#   python3 tools/headless/ba-sheet.py <before.jpg> <after.jpg> "<one Russian line: what changed, with a number>" <out.jpg> [stack]
# before/after pairs for the owner's social media: same moment side by side (or stacked), «было» / «стало», one caption line
import sys
from PIL import Image, ImageDraw, ImageFont
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def tag(im, text, color):
    d = ImageDraw.Draw(im); f = ImageFont.truetype(F, max(22, im.width // 28))
    w = d.textbbox((0, 0), text, font=f)[2]
    d.rounded_rectangle((18, 18, 18 + w + 28, 18 + f.size + 22), 10, fill=(0, 0, 0, 170)); d.text((32, 26), text, font=f, fill=color)
def pair(a, b, caption, out, stack=False, width=1920):
    A, B = Image.open(a).convert('RGB'), Image.open(b).convert('RGB')
    if stack:
        B = B.resize((A.width, round(B.height * A.width / B.width)))
        im = Image.new('RGB', (A.width, A.height + B.height + 6), (12, 12, 14)); im.paste(A, (0, 0)); im.paste(B, (0, A.height + 6))
        tag(A, '', 0); ta, tb = (0, 0), (0, A.height + 6)
    else:
        h = min(A.height, B.height); A = A.resize((round(A.width * h / A.height), h)); B = B.resize((round(B.width * h / B.height), h))
        im = Image.new('RGB', (A.width + B.width + 6, h), (12, 12, 14)); im.paste(A, (0, 0)); im.paste(B, (A.width + 6, 0))
        ta, tb = (0, 0), (A.width + 6, 0)
    s = width / im.width; im = im.resize((width, round(im.height * s)))
    cap = 64; full = Image.new('RGB', (im.width, im.height + cap), (12, 12, 14)); full.paste(im, (0, 0))
    d = ImageDraw.Draw(full); f = ImageFont.truetype(F, 28)
    d.text((24, im.height + 16), caption, font=f, fill=(235, 235, 235))
    for (x, y), t, c in ((ta, 'БЫЛО', (255, 190, 110)), (tb, 'СТАЛО', (140, 240, 150))):
        x, y = round(x * s), round(y * s); fb = ImageFont.truetype(F, 34); w = d.textbbox((0, 0), t, font=fb)[2]
        d.rounded_rectangle((x + 16, y + 16, x + 16 + w + 28, y + 16 + 52), 10, fill=(0, 0, 0)); d.text((x + 30, y + 22), t, font=fb, fill=c)
    full.save(out, quality=86)
if __name__ == '__main__':
    pair(*sys.argv[1:4], sys.argv[4], stack=len(sys.argv) > 5 and sys.argv[5] == 'stack')
