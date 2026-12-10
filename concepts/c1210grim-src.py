"""Grim hero concept sheet (Dec 10, 2026 night shift). Run: python3 c1210grim-src.py out.png
Not used by the app. When he picks heroes, port the chosen ones into study-decks tools/art/build.py
(which generates grim.js); never hand-edit grim.js."""
"""Tiny pixel-art kit: shapes with automatic cylinder shading and a black outline."""
import sys, random
import numpy as np
from PIL import Image, ImageDraw

def hx(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

# muted "Grim" ramps: dark -> light
R = {
    'steel': ['#2b2f38', '#434955', '#646b78', '#8d949e', '#b3b9c0'],
    'iron':  ['#1a1b20', '#272930', '#393c45', '#50545f', '#6c717d'],
    'crim':  ['#3a1a1e', '#5a2a2e', '#7d3a3c', '#9c5450'],
    'navy':  ['#1c2333', '#2c3547', '#3f4b63', '#5d6b85'],
    'leath': ['#2a1d17', '#3f2b22', '#5e4032', '#7f5a43'],
    'wood':  ['#2e2118', '#4a3526', '#6b4f36', '#8a6a49'],
    'moss':  ['#1d2a20', '#2a3a2c', '#3d5440', '#5a7558'],
    'olive': ['#2b2b1c', '#414129', '#5c5a3a', '#7a7650'],
    'gold':  ['#5e4620', '#8a6a2e', '#b89445', '#d9bd6e'],
    'skin':  ['#4f3328', '#6e4a3a', '#9b6b52', '#c08d6e'],
    'skin2': ['#3a2620', '#5a3a2c', '#7c5340', '#9e6f55'],
    'plum':  ['#24192e', '#3a2c45', '#55406a', '#77608f'],
    'ash':   ['#2a2a2e', '#3e3e44', '#5a5a62', '#7c7c84'],
    'bone':  ['#5e5648', '#857a66', '#a89c84', '#cfc3a6'],
    'hair':  ['#1c1512', '#2e221b', '#46352a', '#5f4a3a'],
    'grey':  ['#3a3a3a', '#5a5a5a', '#7e7e7e', '#a8a8a8'],
    'teal':  ['#16282a', '#214044', '#33605f', '#4f8a82'],
    'ember': ['#5a1e12', '#8a3418', '#c0602a', '#e8a050'],
    'frost': ['#20324a', '#2f4f70', '#4f7ea0', '#8cc0d8'],
    'fur':   ['#2c241e', '#46392f', '#655446', '#8a7562'],
}
OUT = hx('#0d0b10')


class Sprite:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.px = np.zeros((h, w, 4), dtype=np.uint8)  # rgba
        self.z = np.full((h, w), -1, dtype=np.int16)    # which "part" a pixel belongs to (for inner outlines)
        self.part = 0

    # ---- masks ----
    def _mask(self, fn):
        im = Image.new('L', (self.w, self.h), 0); d = ImageDraw.Draw(im); fn(d)
        return np.array(im) > 0

    def poly(self, pts): return self._mask(lambda d: d.polygon(pts, fill=255))
    def ell(self, x0, y0, x1, y1): return self._mask(lambda d: d.ellipse([x0, y0, x1, y1], fill=255))
    def rect(self, x0, y0, x1, y1): return self._mask(lambda d: d.rectangle([x0, y0, x1, y1], fill=255))
    def line(self, pts, width=1): return self._mask(lambda d: d.line(pts, fill=255, width=width))

    # ---- painting ----
    def fill(self, mask, color, edge=False):
        c = hx(color) if isinstance(color, str) else color
        self.px[mask] = (*c, 255)
        self.part += 1
        self.z[mask] = self.part
        if edge: self._edge(mask)

    def shade(self, mask, ramp, light=0.25, dark=0.66, deep=0.9, top=1, edge=True, flip=False):
        """Cylinder shading: light on the left edge (light comes from top-left), shadow on the right."""
        ramp = R[ramp] if isinstance(ramp, str) else ramp
        n = len(ramp)
        ys, xs = np.nonzero(mask)
        if not len(ys): return
        out = mask.copy()
        cols = {}
        for y in np.unique(ys):
            row = xs[ys == y]; cols[y] = (row.min(), row.max())
        ymin = ys.min()
        for y, x in zip(ys, xs):
            a, b = cols[y]
            t = 0.5 if b == a else (x - a) / (b - a)
            if flip: t = 1 - t
            base = n - 2 if n >= 4 else 1
            if t < light: i = n - 1
            elif t > deep and n >= 4: i = 0
            elif t > dark: i = base - 1
            else: i = base
            if y - ymin < top and i < n - 1: i += 1
            c = hx(ramp[max(0, min(n - 1, i))])
            self.px[y, x] = (*c, 255)
        self.part += 1
        self.z[mask] = self.part
        if edge: self._edge(mask)

    def _edge(self, mask):
        """Darken this part's border where it meets a different, earlier part (soft inner outline)."""
        h, w = mask.shape
        m = mask
        nb = np.zeros_like(m)
        nb[1:, :] |= ~m[:-1, :]; nb[:-1, :] |= ~m[1:, :]; nb[:, 1:] |= ~m[:, :-1]; nb[:, :-1] |= ~m[:, 1:]
        border = m & nb
        under = np.zeros_like(m)
        # only where the neighbour outside is an opaque different part
        op = self.px[:, :, 3] > 0
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.zeros_like(m)
            ys, xs = np.nonzero(border)
            ny, nx = ys + dy, xs + dx
            ok = (ny >= 0) & (ny < h) & (nx >= 0) & (nx < w)
            ys, xs, ny, nx = ys[ok], xs[ok], ny[ok], nx[ok]
            hit = op[ny, nx] & ~m[ny, nx]
            sh[ys[hit], xs[hit]] = True
            under |= sh
        self.px[under, :3] = (self.px[under, :3].astype(int) * 0.55).astype(np.uint8)

    def dot(self, x, y, color):
        self.px[y, x] = (*hx(color), 255)

    def dots(self, pts, color):
        for x, y in pts: self.dot(x, y, color)

    def outline(self):
        a = self.px[:, :, 3] > 0
        h, w = a.shape
        ring = np.zeros_like(a)
        ring[1:, :] |= a[:-1, :]; ring[:-1, :] |= a[1:, :]; ring[:, 1:] |= a[:, :-1]; ring[:, :-1] |= a[:, 1:]
        ring &= ~a
        self.px[ring] = (*OUT, 255)

    def image(self, scale=1):
        im = Image.fromarray(self.px, 'RGBA')
        return im.resize((self.w * scale, self.h * scale), Image.NEAREST) if scale > 1 else im

W, H = 48, 72


def legs(s, ramp, boots, stance=2):
    # back leg, then front leg (slightly forward)
    s.shade(s.poly([(19, 46), (24, 46), (23, 65), (19, 65)]), ramp)
    s.shade(s.poly([(25, 46), (30, 46), (31 + stance, 65), (27 + stance, 65)]), ramp)
    s.shade(s.rect(17, 64, 24, 68), boots, top=1)
    s.shade(s.rect(26 + stance, 64, 34 + stance, 68), boots, top=1)


def knight_classic():
    s = Sprite(W, H)
    legs(s, 'steel', 'iron')
    s.shade(s.ell(18, 53, 23, 58), 'steel')                       # knee cops
    s.shade(s.ell(26, 53, 31, 58), 'steel')
    s.shade(s.poly([(17, 22), (32, 22), (31, 41), (18, 41)]), 'steel')  # cuirass
    s.shade(s.poly([(18, 40), (31, 40), (32, 47), (17, 47)]), 'steel')  # faulds
    s.shade(s.poly([(20, 26), (29, 26), (30, 53), (19, 53)]), 'crim', top=0)  # tabard
    for y in range(27, 53, 1):
        pass
    s.fill(s.line([(20, 27), (19, 52)]), R['gold'][1]); s.fill(s.line([(29, 27), (30, 52)]), R['gold'][1])
    s.fill(s.rect(19, 39, 30, 40), R['leath'][1])                    # belt
    s.fill(s.rect(24, 39, 25, 40), R['gold'][3])
    s.shade(s.poly([(23, 30), (26, 30), (26, 34), (24.5, 36), (23, 34)]), 'gold', edge=False)  # tabard emblem
    # shield (back arm)
    s.shade(s.poly([(6, 25), (19, 25), (19, 37), (12.5, 48), (6, 37)]), 'navy', light=.2)
    s.fill(s.line([(6, 25), (19, 25)]), R['gold'][2])
    s.fill(s.line([(12, 27), (12, 44)], 2), R['gold'][1]); s.fill(s.line([(8, 33), (17, 33)], 2), R['gold'][1])
    s.shade(s.ell(13, 23, 21, 30), 'steel')                       # back pauldron
    # front arm + sword
    s.shade(s.poly([(30, 26), (35, 27), (36, 38), (32, 38)]), 'steel')
    s.fill(s.poly([(35, 44), (38, 44), (40, 66), (39, 68), (37, 66)]), R['steel'][3])  # blade
    s.fill(s.line([(37, 45), (39, 66)]), R['steel'][1])
    s.fill(s.line([(32, 43), (40, 43)], 2), R['gold'][2])           # crossguard
    s.fill(s.line([(34, 38), (35, 42)], 2), R['leath'][2])          # grip
    s.shade(s.ell(32, 37, 37, 42), 'iron')                         # gauntlet
    s.shade(s.ell(28, 20, 36, 28), 'steel')                        # front pauldron
    # head
    s.shade(s.rect(22, 17, 28, 21), 'iron')                        # gorget
    s.shade(s.poly([(21, 10), (23, 8), (28, 8), (30, 10), (30, 19), (21, 19)]), 'steel', top=1)
    s.fill(s.rect(24, 13, 30, 13), R['iron'][0])                   # visor slit
    s.dots([(27, 15), (29, 15), (27, 17), (29, 17)], R['iron'][0])  # breaths
    s.fill(s.line([(25, 8), (25, 19)]), R['steel'][1])             # helm ridge
    s.shade(s.poly([(24, 8), (26, 5), (24, 4), (20, 6), (17, 11), (19, 12), (22, 9)]), 'crim', top=0)  # crest flowing back
    s.outline()
    return s



def knight_iron():
    s = Sprite(W, H)
    s.shade(s.poly([(20, 20), (29, 20), (26, 40), (12, 66), (8, 64), (14, 44)]), 'navy', flip=True)   # cloak behind
    legs(s, 'iron', 'iron', stance=1)
    s.shade(s.ell(18, 52, 23, 57), 'iron'); s.shade(s.ell(26, 52, 31, 57), 'iron')
    s.shade(s.poly([(17, 22), (32, 22), (31, 41), (18, 41)]), 'iron')
    s.fill(s.line([(24, 23), (24, 40)]), R['iron'][4])
    s.shade(s.poly([(17, 40), (32, 40), (33, 49), (16, 49)]), 'iron')     # tassets
    s.fill(s.line([(17, 44), (32, 44)]), R['iron'][0])
    s.fill(s.rect(18, 39, 31, 40), R['leath'][1])
    s.shade(s.poly([(14, 18), (34, 18), (36, 25), (12, 25)]), 'fur', top=1)   # fur mantle
    s.dots([(15, 24), (18, 25), (22, 24), (27, 25), (31, 24), (34, 25)], R['fur'][0])
    # greatsword planted in front, both hands on the grip
    s.fill(s.poly([(33, 40), (36, 40), (36, 66), (34.5, 69), (33, 66)]), R['steel'][3])
    s.fill(s.line([(35, 41), (35, 66)]), R['steel'][1])
    s.fill(s.line([(29, 39), (40, 39)], 2), R['iron'][3])
    s.fill(s.rect(34, 30, 35, 38), R['leath'][2]); s.shade(s.ell(33, 27, 36, 30), 'gold')
    s.shade(s.poly([(29, 26), (34, 27), (35, 36), (31, 36)]), 'iron')
    s.shade(s.ell(31, 32, 37, 37), 'iron')                         # gauntlets
    s.shade(s.ell(13, 21, 20, 28), 'iron'); s.shade(s.ell(28, 21, 35, 28), 'iron')
    s.shade(s.rect(22, 16, 28, 19), 'iron')
    # hounskull helm: pointed visor
    s.shade(s.poly([(21, 9), (23, 7), (28, 7), (30, 10), (34, 14), (30, 17), (21, 18)]), 'iron', top=1)
    s.fill(s.line([(25, 12), (32, 13)]), R['iron'][0])
    s.dots([(29, 15), (31, 15)], R['iron'][0])
    s.dots([(26, 12), (27, 12)], R['ember'][2])                      # a faint glint in the visor
    s.outline()
    return s


def wizard_grey():
    s = Sprite(W, H)
    s.shade(s.poly([(14, 24), (19, 23), (16, 50), (11, 48)]), 'ash')     # back sleeve
    s.shade(s.poly([(19, 21), (30, 21), (35, 67), (14, 67)]), 'ash', top=0)  # robe
    s.shade(s.poly([(22, 40), (27, 40), (29, 67), (21, 67)]), 'navy', top=0)  # under-robe split
    s.fill(s.rect(18, 38, 31, 39), R['bone'][1])                          # rope belt
    s.fill(s.line([(22, 39), (21, 48)]), R['bone'][1]); s.fill(s.line([(23, 39), (23, 46)]), R['bone'][1])
    # staff
    s.fill(s.rect(37, 9, 38, 69), R['wood'][2]); s.fill(s.rect(38, 9, 38, 69), R['wood'][1])
    s.fill(s.poly([(35, 9), (37, 6), (39, 6), (41, 9), (38, 11)]), R['wood'][1])
    s.shade(s.poly([(38, 0), (40, 4), (38, 9), (36, 4)]), 'frost', top=1)
    s.dots([(34, 2), (42, 6), (41, 1)], R['frost'][3])
    # front sleeve + hand on staff
    s.shade(s.poly([(28, 23), (33, 25), (38, 36), (33, 38)]), 'ash')
    s.shade(s.ell(35, 33, 39, 37), 'skin')
    # hood, shadowed face, long beard
    s.shade(s.poly([(17, 19), (32, 19), (33, 26), (16, 26)]), 'ash', top=1)     # mantle
    s.shade(s.ell(18, 6, 31, 22), 'ash', top=2)
    s.fill(s.ell(22, 10, 30, 21), R['ash'][0])
    s.shade(s.rect(24, 12, 29, 17), 'skin2', top=0, edge=False)
    s.dots([(26, 14), (28, 14)], R['bone'][3])
    s.shade(s.poly([(24, 16), (29, 16), (29, 22), (27, 29), (25, 22)]), 'bone', top=0)
    s.outline()
    return s


def wizard_ember():
    s = Sprite(W, H)
    s.shade(s.poly([(19, 23), (30, 23), (34, 67), (15, 67)]), 'plum', top=0)
    s.fill(s.line([(24, 30), (24, 67)]), R['gold'][1])
    s.fill(s.rect(18, 37, 31, 39), R['leath'][2])
    s.shade(s.ell(17, 39, 21, 45), 'leath')                               # pouch
    s.shade(s.poly([(14, 25), (20, 24), (18, 44), (12, 42)]), 'plum')     # back sleeve
    # open book in the back hand
    s.shade(s.poly([(8, 40), (17, 38), (18, 44), (9, 46)]), 'bone', top=0)
    s.fill(s.line([(13, 39), (13, 45)]), R['leath'][1])
    s.shade(s.ell(14, 42, 18, 46), 'skin')
    # front arm raised with an ember
    s.shade(s.poly([(28, 25), (33, 27), (37, 34), (33, 37)]), 'plum')
    s.shade(s.ell(35, 31, 39, 35), 'skin')
    s.shade(s.ell(36, 24, 42, 30), 'ember', top=1, edge=False)
    s.dots([(40, 21), (43, 26), (37, 21), (44, 23)], R['ember'][3])
    # face with short beard, wide hat
    s.shade(s.rect(22, 12, 29, 21), 'skin', top=0)
    s.dots([(26, 16), (28, 16)], R['hair'][0])
    s.fill(s.line([(25, 15), (28, 15)]), R['hair'][1])
    s.shade(s.poly([(23, 20), (29, 20), (29, 23), (26, 26), (23, 23)]), 'hair', top=0)
    s.fill(s.line([(26, 19), (28, 19)]), R['hair'][1])
    s.shade(s.poly([(14, 13), (35, 12), (33, 15), (16, 15)]), 'plum', top=1)       # brim
    s.shade(s.poly([(19, 12), (29, 12), (27, 5), (22, 0), (20, 3), (23, 5)]), 'plum', top=1)  # crown, tip bent back
    s.fill(s.rect(20, 10, 28, 11), R['gold'][1])
    s.outline()
    return s


def ranger_warden():
    s = Sprite(W, H)
    s.shade(s.poly([(18, 18), (30, 18), (31, 30), (10, 58), (7, 54), (15, 32)]), 'moss', flip=True)   # cloak behind
    # longbow held upright in the back hand
    s.fill(s.line([(11, 14), (8, 30), (8, 44), (11, 60)], 2), R['wood'][2])
    s.fill(s.line([(12, 15), (12, 59)]), R['bone'][2])
    legs(s, 'leath', 'leath', stance=2)
    s.shade(s.poly([(18, 22), (31, 22), (30, 42), (19, 42)]), 'leath')     # jerkin
    s.fill(s.line([(19, 24), (30, 38)], 2), R['leath'][0])              # quiver strap
    s.shade(s.poly([(18, 40), (31, 40), (33, 50), (16, 50)]), 'moss', top=0)  # tunic skirt
    s.fill(s.rect(18, 39, 31, 40), R['leath'][0]); s.fill(s.rect(23, 39, 24, 40), R['gold'][2])
    # quiver over the shoulder
    s.shade(s.poly([(14, 14), (18, 12), (21, 30), (17, 31)]), 'leath')
    s.dots([(14, 12), (16, 11), (18, 10)], R['bone'][3])
    s.shade(s.ell(9, 31, 14, 36), 'skin')                              # back hand on the bow
    # front arm with a short knife
    s.shade(s.poly([(29, 24), (33, 26), (35, 38), (31, 38)]), 'leath')
    s.shade(s.ell(31, 37, 35, 41), 'skin')
    s.fill(s.line([(34, 41), (37, 48)], 2), R['steel'][3])
    # hood
    s.shade(s.poly([(16, 19), (32, 19), (33, 25), (15, 25)]), 'moss', top=1)
    s.shade(s.poly([(18, 12), (21, 7), (26, 5), (30, 8), (32, 13), (31, 20), (19, 21)]), 'moss', top=1)
    s.fill(s.poly([(25, 11), (29, 10), (31, 13), (31, 19), (25, 19)]), R['moss'][0])
    s.shade(s.poly([(26, 12), (29, 11), (30, 13), (30, 18), (26, 18)]), 'skin', top=0, edge=False)
    s.dots([(28, 14), (30, 14)], R['hair'][0])
    s.fill(s.rect(26, 17, 31, 18), R['moss'][1])                       # scarf over the mouth
    s.fill(s.line([(21, 8), (19, 13)]), R['moss'][3])
    s.outline()
    return s


def ranger_scout():
    s = Sprite(W, H)
    # bow on the back
    s.fill(s.line([(13, 14), (10, 26), (12, 40), (20, 50)], 2), R['wood'][2])
    legs(s, 'olive', 'leath', stance=3)
    s.fill(s.rect(19, 56, 23, 63), R['leath'][2]); s.fill(s.rect(28, 56, 32, 63), R['leath'][2])  # wraps
    s.shade(s.poly([(18, 21), (31, 21), (30, 42), (19, 42)]), 'olive')
    s.shade(s.poly([(17, 34), (32, 34), (31, 42), (18, 42)]), 'leath')    # leather vest
    s.fill(s.rect(18, 41, 31, 42), R['leath'][0])
    s.shade(s.poly([(18, 42), (31, 42), (32, 48), (17, 48)]), 'olive', top=0)
    s.shade(s.poly([(13, 17), (35, 17), (33, 28), (24, 31), (15, 28)]), 'fur', top=1)  # fur mantle
    s.dots([(15, 27), (19, 29), (24, 30), (29, 29), (32, 27)], R['fur'][0])
    s.shade(s.poly([(14, 24), (19, 24), (17, 40), (12, 39)]), 'olive')   # back arm
    s.shade(s.ell(12, 38, 16, 42), 'skin2')
    s.fill(s.line([(13, 42), (10, 50)], 2), R['steel'][3])             # dagger (back hand)
    s.shade(s.poly([(29, 24), (34, 26), (36, 37), (32, 37)]), 'olive')
    s.shade(s.ell(32, 36, 36, 40), 'skin2')
    s.fill(s.line([(35, 40), (39, 47)], 2), R['steel'][3])             # dagger (front hand)
    # face, hood down, short hair
    s.shade(s.poly([(20, 7), (29, 6), (31, 10), (31, 19), (21, 19)]), 'skin2', top=0)
    s.shade(s.poly([(19, 6), (24, 3), (30, 4), (32, 8), (29, 9), (25, 8), (21, 12), (19, 11)]), 'hair', top=1)
    s.dots([(27, 12), (30, 12)], R['hair'][0])
    s.fill(s.line([(27, 16), (29, 16)]), R['skin2'][0])
    s.shade(s.poly([(16, 15), (21, 13), (23, 19), (18, 21)]), 'olive', top=0)   # hood folded down
    s.outline()
    return s


HEROES = [
    ('knight_classic', 'Crusader', 'Knight', knight_classic),
    ('knight_iron', 'Iron Warden', 'Knight', knight_iron),
    ('wizard_grey', 'Grey Sage', 'Wizard', wizard_grey),
    ('wizard_ember', 'Ember Scholar', 'Wizard', wizard_ember),
    ('ranger_warden', 'Hooded Warden', 'Ranger', ranger_warden),
    ('ranger_scout', 'Fur Scout', 'Ranger', ranger_scout),
]

R['stone'] = ['#1f1e23', '#2f2d33', '#45424a', '#5e5961', '#7b747b', '#958d92']
BW, BH = 96, 96

def crack(s, x, y, n, rnd, col):
    for _ in range(n):
        if 0 <= x < BW and 0 <= y < BH and s.px[y, x, 3]: s.dot(x, y, col)
        x += rnd.choice([-1, 0, 1]); y += rnd.choice([0, 1, 1])

def moss(s, mask, rnd, dens=0.45):
    import numpy as np
    ys, xs = np.nonzero(mask)
    top = {}
    for y, x in zip(ys, xs): top[x] = min(top.get(x, 999), y)
    for x, y0 in top.items():
        depth = rnd.randint(1, 4)
        for y in range(y0, y0 + depth):
            if mask[y, x] and rnd.random() < (0.95 if y == y0 else dens):
                s.dot(x, y, R['moss'][rnd.choice([2, 3, 3]) if y == y0 else rnd.choice([1, 2])])

def golem():
    rnd = random.Random(7)
    s = Sprite(BW, BH)
    # legs
    s.shade(s.poly([(30, 62), (44, 62), (43, 90), (28, 90)]), 'stone', light=.2)
    s.shade(s.poly([(52, 62), (66, 62), (69, 90), (54, 90)]), 'stone', light=.2)
    s.shade(s.ell(25, 84, 46, 94), 'stone', top=2); s.shade(s.ell(51, 84, 73, 94), 'stone', top=2)
    # back arm (hangs behind)
    s.shade(s.poly([(12, 30), (26, 28), (24, 62), (10, 64)]), 'stone')
    s.shade(s.ell(5, 58, 27, 80), 'stone', top=2)
    # body boulder
    body = s.ell(20, 22, 76, 70)
    s.shade(body, 'stone', light=.18, dark=.62, top=2)
    moss(s, body, rnd)
    # chest rune glow
    s.shade(s.ell(40, 38, 56, 54), 'teal', top=0)
    s.fill(s.poly([(48, 40), (53, 46), (48, 52), (43, 46)]), R['frost'][3])
    s.fill(s.rect(47, 44, 49, 48), '#d8f4f0')
    for x, y in [(38, 46), (58, 46), (48, 35), (48, 57), (40, 39), (56, 53)]: s.dot(x, y, R['teal'][3])
    # shoulders
    s.shade(s.ell(12, 20, 34, 38), 'stone', top=2); moss(s, s.ell(12, 20, 34, 38), rnd, .3)
    s.shade(s.ell(62, 20, 86, 38), 'stone', top=2); moss(s, s.ell(62, 20, 86, 38), rnd, .3)
    # front arm and big fist
    s.shade(s.poly([(70, 32), (84, 32), (88, 62), (72, 64)]), 'stone')
    s.shade(s.ell(68, 58, 92, 82), 'stone', top=2)
    for x in (73, 79, 85): s.fill(s.line([(x, 72), (x + 1, 80)]), R['stone'][1])
    # head sunk between the shoulders
    s.shade(s.poly([(38, 10), (58, 10), (62, 18), (60, 28), (36, 28), (34, 18)]), 'stone', top=2)
    moss(s, s.poly([(38, 10), (58, 10), (62, 18), (60, 28), (36, 28), (34, 18)]), rnd, .35)
    s.fill(s.rect(36, 18, 60, 20), R['stone'][0])
    s.fill(s.rect(42, 19, 45, 20), R['frost'][3]); s.fill(s.rect(51, 19, 54, 20), R['frost'][3])
    s.dots([(43, 19), (52, 19)], '#e8fbff')
    # cracks
    for (x, y, n) in [(30, 40, 14), (64, 44, 12), (36, 58, 9), (58, 26, 6), (33, 70, 10), (60, 70, 10), (80, 40, 10)]:
        crack(s, x, y, n, rnd, R['stone'][0])
    # stone grain: speckle one shade up or down so it reads as rock, not clay
    import numpy as np
    ramp = [tuple(int(c[i:i+2], 16) for i in (1, 3, 5)) for c in R['stone']]
    idx = {c: i for i, c in enumerate(ramp)}
    for y in range(BH):
        for x in range(BW):
            c = tuple(int(v) for v in s.px[y, x, :3])
            if s.px[y, x, 3] and c in idx and rnd.random() < 0.16:
                j = idx[c] + rnd.choice([-1, 1])
                if 0 <= j < len(ramp): s.px[y, x, :3] = ramp[j]
    # plate seams: dark line with a lit lip under it
    for pts in [[(24, 47), (34, 45), (40, 47)], [(56, 47), (64, 45), (74, 48)], [(28, 60), (48, 63), (68, 60)],
                [(12, 46), (25, 45)], [(71, 46), (86, 45)], [(29, 76), (44, 76)], [(53, 76), (68, 76)]]:
        for a, c in zip(pts, pts[1:]):
            s.fill(s.line([a, c]), R['stone'][0])
            s.fill(s.line([(a[0], a[1] + 1), (c[0], c[1] + 1)]), R['stone'][4])
    s.outline()
    return s

from PIL import Image, ImageDraw, ImageFont
F = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
def font(w, s):
    try: return ImageFont.truetype(F % w, s)
    except Exception: return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', s)
BG, PANEL, INK, DIM, GOLD = (18, 17, 22), (28, 26, 33), (233, 228, 220), (150, 144, 156), (201, 165, 92)
SW = 1170
sheet = Image.new('RGBA', (SW, 2000), BG + (255,))
d = ImageDraw.Draw(sheet)
d.text((48, 40), 'GRIM HEROES', font=font('Bold', 22), fill=GOLD)
d.text((48, 70), 'Concept sheet for Study Decks', font=font('SemiBold', 44), fill=INK)
d.text((48, 126), 'Muted colors, black outline, real proportions (not chibi). Pick a number for each class.', font=font('Regular', 24), fill=DIM)
x0, y0, cw, ch = 30, 180, 360, 470
for i, (_, name, cls, fn) in enumerate(HEROES):
    cx, cy = x0 + (i % 3) * (cw + 15), y0 + (i // 3) * (ch + 15)
    d.rounded_rectangle([cx, cy, cx + cw, cy + ch], 22, fill=PANEL + (255,))
    # ground and soft shadow
    d.ellipse([cx + 90, cy + 372, cx + 270, cy + 392], fill=(14, 13, 18, 255))
    sp = fn().image(5)
    sheet.alpha_composite(sp, (cx + (cw - sp.width) // 2, cy + 22))
    # tiny real-size preview (2x) in the corner
    d.text((cx + 22, cy + 398), f'{i + 1}', font=font('Bold', 30), fill=GOLD)
    d.text((cx + 58, cy + 396), name, font=font('SemiBold', 30), fill=INK)
    d.text((cx + 58, cy + 434), cls, font=font('Regular', 22), fill=DIM)
by = y0 + 2 * (ch + 15)
d.rounded_rectangle([30, by, SW - 30, by + 420], 22, fill=PANEL + (255,))
g = golem().image(4)
d.ellipse([90, by + 360, 410, by + 392], fill=(14, 13, 18, 255))
sheet.alpha_composite(g, (60, by + 14))
d.text((480, by + 70), '7', font=font('Bold', 30), fill=GOLD)
d.text((518, by + 66), 'Boss style: Stone Warden', font=font('SemiBold', 32), fill=INK)
lines = ['Bosses get twice the pixels of heroes,', 'so they feel big and detailed next to', 'your party: stone grain, seams, moss,', 'and one glowing weak spot.']
for j, t in enumerate(lines): d.text((518, by + 118 + j * 34), t, font=font('Regular', 25), fill=DIM)
d.text((518, by + 290), 'Heroes: 48 x 72 pixels   Bosses: 96 x 96', font=font('Medium', 22), fill=GOLD)
sheet = sheet.crop((0, 0, SW, by + 450))
sheet.convert('RGB').save(sys.argv[1], optimize=True)
print(sheet.size)
