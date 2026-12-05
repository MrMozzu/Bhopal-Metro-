"""Generates the Bhopal Metro app icon set. Usage: python make_logo.py <assets_dir>"""
import sys
from PIL import Image, ImageDraw

NAVY = (13, 59, 120, 255)
NAVY_LIGHT = (24, 78, 148, 255)
ORANGE = (240, 128, 30, 255)
BLUE = (64, 160, 255, 255)
WHITE = (255, 255, 255, 255)

ORANGE_PTS = [(38, 16), (38, 58), (62, 82)]
BLUE_PTS = [(16, 44), (64, 44), (84, 24)]
CROSS = (38, 44)

def draw_mark(img, scale, cx, cy, mono=False, bg=NAVY):
    """Draws the mark (defined on a 100x100 grid centred at 50,49) into img."""
    d = ImageDraw.Draw(img)
    S = img.size[0] * scale / 100.0
    ox = img.size[0] * cx - 50 * S
    oy = img.size[1] * cy - 49 * S
    P = lambda p: (ox + p[0] * S, oy + p[1] * S)
    w = int(10 * S)
    def poly(pts, col):
        d.line([P(p) for p in pts], fill=col, width=w, joint='curve')
        for p in (pts[0], pts[-1]):
            x, y = P(p); r = 6.2 * S
            d.ellipse([x - r, y - r, x + r, y + r], fill=WHITE)
            r2 = 2.8 * S
            d.ellipse([x - r2, y - r2, x + r2, y + r2], fill=col if not mono else (0, 0, 0, 0))
    poly(BLUE_PTS, WHITE if mono else BLUE)
    poly(ORANGE_PTS, WHITE if mono else ORANGE)
    x, y = P(CROSS)
    r = 10 * S
    d.ellipse([x - r, y - r, x + r, y + r], fill=WHITE)
    r = 5 * S
    d.ellipse([x - r, y - r, x + r, y + r], fill=(0, 0, 0, 0) if mono else bg)

def render(size, scale, background, mono=False, glow=True):
    big = size * 4
    img = Image.new('RGBA', (big, big), background if background else (0, 0, 0, 0))
    if background and glow:
        d = ImageDraw.Draw(img)
        r = big * 0.40
        d.ellipse([big / 2 - r, big * 0.49 - r, big / 2 + r, big * 0.49 + r], fill=NAVY_LIGHT)
    draw_mark(img, scale, 0.5, 0.49, mono=mono, bg=NAVY_LIGHT if (background and glow) else NAVY)
    return img.resize((size, size), Image.LANCZOS)

out = sys.argv[1]
render(1024, 0.86, NAVY).save(f'{out}/icon.png')
# Android adaptive icon: foreground inside the 66% safe zone, solid background layer.
render(1024, 0.56, None).save(f'{out}/android-icon-foreground.png')
Image.new('RGBA', (1024, 1024), NAVY).save(f'{out}/android-icon-background.png')
render(1024, 0.56, None, mono=True).save(f'{out}/android-icon-monochrome.png')
render(1024, 0.80, None).save(f'{out}/splash-icon.png')
render(48, 0.9, NAVY).save(f'{out}/favicon.png')
render(512, 0.86, NAVY).save(f'{out}/../logo-preview.png')
print('ok')
