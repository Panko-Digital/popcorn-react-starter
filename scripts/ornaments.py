"""Run fontforge -lang=py -script scripts/ornaments.py from the starter."""
import fontforge
from math import cos, sin, pi

font = fontforge.font()
font.fontname = 'PopcornOrnaments'
font.familyname = font.fullname = 'Popcorn Ornaments'
font.copyright = 'Original Popcorn ornaments'
font.ascent, font.descent = 850, 150

# Each glyph is a ring of tapered petals, rays or engraved lozenges.
for code, count, neck, width, tip in [
    (0x2733, 8, 40, 48, 425), (0x273F, 6, 55, 170, 425),
    (0x2727, 4, 90, 75, 460), (0x273A, 16, 135, 43, 445),
    (0x2736, 3, 35, 185, 445), (0x2726, 4, 0, 130, 450),
]:
    glyph = font.createChar(code)
    pen = glyph.glyphPen()
    for i in range(count):
        angle = 2*pi*i/count
        def point(x, y):
            return (round(500+x*cos(angle)-y*sin(angle)),
                    round(350+x*sin(angle)+y*cos(angle)))
        pen.moveTo(point(neck, 0))
        pen.curveTo(point(170,width), point(350,width), point(tip,0))
        pen.curveTo(point(350,-width), point(170,-width), point(neck,0))
        pen.closePath()
    del pen
    glyph.removeOverlap()
    glyph.round()
    glyph.width = 1000
font.generate('src/ornaments.woff')
