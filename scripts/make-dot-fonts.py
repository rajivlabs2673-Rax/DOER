"""Builds the dot-matrix fonts the Lock Screen countdown uses (targets/lock-activity).

DOERDots draws the lit dots of each digit and DOERDotsGrid every dot of the 5×7 cell. Stacked
(grid under lit) they look like the app's DotMatrix clock (components/DotMatrix.tsx), with slightly
fuller dots. Each lit dot has a thin crescent cut from its lower right, where the dim grid dot
underneath shows through as a shadow, so the dots look raised. The shading lives in the one font,
so it can never drift off the digits. Run: python3 scripts/make-dot-fonts.py
"""
import math, os, sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen

GLYPHS = {
    '0': [' ### ', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
    '1': ['  #  ', ' ##  ', '  #  ', '  #  ', '  #  ', '  #  ', ' ### '],
    '2': [' ### ', '#   #', '    #', '   # ', '  #  ', ' #   ', '#####'],
    '3': ['#####', '   # ', '  #  ', '   # ', '    #', '#   #', ' ### '],
    '4': ['   # ', '  ## ', ' # # ', '#  # ', '#####', '   # ', '   # '],
    '5': ['#####', '#    ', '#### ', '    #', '    #', '#   #', ' ### '],
    '6': ['  ## ', ' #   ', '#    ', '#### ', '#   #', '#   #', ' ### '],
    '7': ['#####', '    #', '   # ', '  #  ', ' #   ', ' #   ', ' #   '],
    '8': [' ### ', '#   #', '#   #', ' ### ', '#   #', '#   #', ' ### '],
    '9': [' ### ', '#   #', '#   #', ' ####', '    #', '   # ', ' ##  '],
    ':': [' ', ' ', '#', ' ', '#', ' ', ' '],
}
NAMES = {**{d: n for d, n in zip('0123456789', ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'])}, ':': 'colon'}

PITCH = 100                 # one dot plus the gap after it
DOT = PITCH / 1.09          # a touch fuller than the app's 0.14 gap, so dots read thicker on the Lock Screen
K = 0.5522847498            # cubic circle constant


def circle(pen, cx, cy, r):
    k = r * K
    pen.moveTo((cx + r, cy))
    pen.curveTo((cx + r, cy + k), (cx + k, cy + r), (cx, cy + r))
    pen.curveTo((cx - k, cy + r), (cx - r, cy + k), (cx - r, cy))
    pen.curveTo((cx - r, cy - k), (cx - k, cy - r), (cx, cy - r))
    pen.curveTo((cx + k, cy - r), (cx + r, cy - k), (cx + r, cy))
    pen.closePath()


def arc(pen, cx, cy, r, a, b):
    """Continues the current contour along a circle from angle a to angle b (radians)."""
    steps = max(1, math.ceil(abs(b - a) / (math.pi / 2)))
    for i in range(steps):
        a0, a1 = a + (b - a) * i / steps, a + (b - a) * (i + 1) / steps
        k = 4 / 3 * math.tan((a1 - a0) / 4)
        p0 = (cx + r * math.cos(a0), cy + r * math.sin(a0))
        p3 = (cx + r * math.cos(a1), cy + r * math.sin(a1))
        p1 = (p0[0] - k * r * math.sin(a0), p0[1] + k * r * math.cos(a0))
        p2 = (p3[0] + k * r * math.sin(a1), p3[1] - k * r * math.cos(a1))
        pen.curveTo(p1, p2, p3)


SHADE = 0.2                 # how far the light circle sits from the dot, as a share of its radius
LIGHT = 3 * math.pi / 4     # light comes from the upper left (font y points up)


def shaded_dot(pen, cx, cy, r):
    """The overlap of the dot and a same-size circle nudged toward the light: a lit bead whose
    lower-right edge is trimmed, so the dim grid dot underneath shows there as a shadow."""
    d = SHADE * r
    alpha = math.acos(d / 2 / r)
    lx, ly = cx + d * math.cos(LIGHT), cy + d * math.sin(LIGHT)
    pen.moveTo((cx + r * math.cos(LIGHT - alpha), cy + r * math.sin(LIGHT - alpha)))
    arc(pen, cx, cy, r, LIGHT - alpha, LIGHT + alpha)                       # the lit side
    arc(pen, lx, ly, r, LIGHT + math.pi - alpha, LIGHT + math.pi + alpha)   # the trimmed side
    pen.closePath()


def build(family, mode, out):
    order = ['.notdef', 'space'] + [NAMES[c] for c in GLYPHS]
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(order)
    cmap = {ord(' '): 'space', **{ord(c): NAMES[c] for c in GLYPHS}}
    fb.setupCharacterMap(cmap)
    glyphs, metrics = {}, {}
    empty = TTGlyphPen(None)
    glyphs['.notdef'] = empty.glyph()
    glyphs['space'] = TTGlyphPen(None).glyph()
    metrics['.notdef'] = (6 * PITCH, 0)
    metrics['space'] = (3 * PITCH, 0)
    for ch, rows in GLYPHS.items():
        tt = TTGlyphPen(None)
        pen = Cu2QuPen(tt, max_err=1, reverse_direction=True)
        cols = len(rows[0])
        for r, row in enumerate(rows):
            for c, cell in enumerate(row):
                cx, cy, rad = c * PITCH + DOT / 2, (6 - r) * PITCH + DOT / 2, DOT / 2
                if mode == 'grid':
                    circle(pen, cx, cy, rad)
                elif cell == '#' and mode == 'lit':
                    shaded_dot(pen, cx, cy, rad)
        glyphs[NAMES[ch]] = tt.glyph()
        metrics[NAMES[ch]] = ((cols + 1) * PITCH, 0)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    ascent = 7 * PITCH
    fb.setupHorizontalHeader(ascent=ascent, descent=-50)
    fb.setupNameTable({'familyName': family, 'styleName': 'Regular', 'psName': family + '-Regular',
                       'fullName': family, 'version': 'Version 1.0'})
    fb.setupOS2(sTypoAscender=ascent, sTypoDescender=-50, usWinAscent=ascent, usWinDescent=50, sCapHeight=ascent, sxHeight=ascent)
    fb.setupPost()
    fb.save(out)


here = os.path.dirname(os.path.abspath(__file__))
dest = os.path.join(here, '..', 'targets', 'lock-activity')
build('DOERDots', 'lit', os.path.join(dest, 'DOERDots.ttf'))
build('DOERDotsGrid', 'grid', os.path.join(dest, 'DOERDotsGrid.ttf'))
print('wrote', dest)
