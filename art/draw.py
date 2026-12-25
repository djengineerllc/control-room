"""Draws the site's pixel art. Needs Python 3 with Pillow and fontTools[woff].

    python3 art/draw.py

Writes into src/assets/img. The output is committed, so the site build
does not need Python.
"""
import io
import random
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src/assets/img"
FONTS = ROOT / "src/assets/fonts"


def pixel_font(weight):
    f = TTFont(FONTS / f"silkscreen-latin-{weight}-normal.woff2")
    f.flavor = None
    buf = io.BytesIO()
    f.save(buf)
    buf.seek(0)
    return ImageFont.truetype(buf, 8)


FONT = pixel_font(400)
BOLD = pixel_font(700)

INK, NIGHT, DARK = "#14160f", "#0a1d22", "#0e2a30"
PETROL, PETROL_LT, PETROL_HI = "#17424a", "#2a6470", "#4b8a94"
BEIGE, BEIGE_LT, BEIGE_DK = "#d8cfb2", "#efe8d2", "#a89e80"
BROWN, BROWN_LT, BROWN_DK = "#6b4a2c", "#8d6540", "#46301c"
AMBER, RED, RED_DK, GREEN = "#ffb52e", "#d8321f", "#7c1a10", "#4fd66a"
GREY, GREY_DK = "#5b6058", "#34382f"


class Pen:
    def __init__(self, w, h, bg):
        self.im = Image.new("RGB", (w, h), bg)
        self.d = ImageDraw.Draw(self.im)
        self.d.fontmode = "1"

    def box(self, x, y, w, h, c):
        self.d.rectangle((x, y, x + w - 1, y + h - 1), fill=c)

    def bevel(self, x, y, w, h, c, hi, lo):
        self.box(x, y, w, h, lo)
        self.box(x, y, w - 1, h - 1, hi)
        self.box(x + 1, y + 1, w - 2, h - 2, c)

    def text(self, x, y, s, c, font=None):
        self.d.text((x, y), s, fill=c, font=font or FONT)

    def centred(self, x, w, y, s, c, font=None):
        font = font or FONT
        self.text(x + (w - int(self.d.textlength(s, font=font)) + 1) // 2, y, s, c, font)

    def cable(self, a, sag, b, c):
        (x0, y0), (x1, y1), (x2, y2) = a, sag, b
        pts = []
        for i in range(41):
            t = i / 40
            pts.append((round((1 - t) ** 2 * x0 + 2 * t * (1 - t) * x1 + t * t * x2),
                        round((1 - t) ** 2 * y0 + 2 * t * (1 - t) * y1 + t * t * y2)))
        self.d.line(pts, fill=c)


def stamp(p, x, y, rows, colours):
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch in colours:
                p.box(x + i, y + j, 1, 1, colours[ch])


SKULL = [
    "...#######...",
    "..#########..",
    ".###########.",
    "o###########o",
    "o##...#...##o",
    "o##...#...##o",
    "o##...#...##o",
    ".#####.#####.",
    "..#########..",
    "...#.#.#.#...",
    "...#.#.#.#...",
]


def rack(p, x, w, top, rng, lights):
    """A server rack; lights is this frame's random source."""
    p.box(x, top, w, 130 - top, INK)
    p.box(x + 1, top + 1, 2, 128 - top, GREY)
    p.box(x + w - 3, top + 1, 2, 128 - top, GREY)
    y = top + 3
    while y < 118:
        kind = rng.choice(["server", "server", "disks", "vent", "beige"])
        h = 12 if kind == "disks" else 8
        ix, iw = x + 4, w - 8
        if kind == "beige":
            p.bevel(ix, y, iw, h, BEIGE, BEIGE_LT, BEIGE_DK)
            p.box(ix + 3, y + 3, iw - 22, 2, BEIGE_DK)
        else:
            p.bevel(ix, y, iw, h, GREY_DK, GREY, INK)
        if kind == "disks":
            for i in range((iw - 6) // 6):
                p.box(ix + 3 + i * 6, y + 2, 5, 8, GREY)
                p.box(ix + 4 + i * 6, y + 3, 3, 1, INK)
                p.box(ix + 5 + i * 6, y + 8, 2, 1, GREEN if lights.random() < .6 else INK)
        elif kind == "vent":
            for i in range(ix + 3, ix + iw - 3, 2):
                p.box(i, y + 2, 1, 4, INK)
        else:
            for i in range(4):
                c = rng.choice([GREEN, GREEN, AMBER])
                p.box(ix + iw - 16 + i * 4, y + 3, 2, 2, c if lights.random() < .6 else INK)
            if kind == "server":
                p.box(ix + 3, y + 3, 8, 1, PETROL_HI)
        y += h + 1


def deck(p, x, y, frame):
    p.box(x, y + 3, 42, 11, GREY)
    p.box(x, y + 14, 42, 4, GREY_DK)
    p.box(x, y + 3, 42, 1, BEIGE_DK)
    p.d.ellipse((x + 2, y + 3, x + 32, y + 13), fill=INK)
    p.d.ellipse((x + 6, y + 5, x + 28, y + 11), outline=GREY_DK)
    p.d.ellipse((x + 12, y + 6, x + 22, y + 10), fill=AMBER)
    dx, dy = [(13, 8), (15, 6), (19, 6), (21, 8), (19, 10), (15, 10)][frame % 6]
    p.box(x + dx, y + dy, 2, 1, RED)
    p.d.line((x + 37, y + 5, x + 35, y + 10, x + 29, y + 10), fill=BEIGE_LT)
    p.box(x + 36, y + 4, 3, 2, BEIGE)


def scene(frame):
    p = Pen(440, 150, PETROL)
    rng, lights = random.Random(7), random.Random(100 + frame)

    # Block wall
    for row, y in enumerate(range(14, 130, 12)):
        p.box(0, y, 440, 1, DARK)
        for x in range(-12 if row % 2 else 0, 440, 24):
            p.box(x, y, 1, 12, DARK)
    # Ceiling, floor
    p.box(0, 0, 440, 13, DARK)
    p.box(0, 12, 440, 2, INK)
    p.box(0, 128, 440, 22, DARK)
    p.box(0, 128, 440, 1, PETROL_LT)
    for y in (134, 142):
        p.box(0, y, 440, 1, NIGHT)
    for i in range(-10, 460, 28):
        p.d.line((i, 149, 220 + (i - 220) * .86, 129), fill=NIGHT)

    # Roof hatch with the mast going out through it
    p.box(136, 0, 34, 14, INK)
    p.box(138, 0, 30, 12, NIGHT)
    for x, y in ((141, 3), (147, 8), (163, 2), (159, 9), (165, 6)):
        p.box(x, y, 1, 1, BEIGE)
    p.box(153, 0, 2, 96, BEIGE_DK)
    p.box(154, 0, 1, 96, GREY)
    p.box(146, 3, 16, 1, BEIGE)
    p.box(149, 7, 10, 1, BEIGE)

    # Cable tray and hanging cables
    p.box(0, 16, 130, 3, GREY)
    p.box(312, 16, 128, 3, GREY)
    for x in range(2, 130, 6):
        p.box(x, 17, 3, 1, INK)
        p.box(x + 312, 17, 3, 1, INK)
    for a, s, b, c in (((40, 18), (90, 48), (153, 30), RED), ((100, 18), (126, 60), (153, 44), AMBER),
                       ((320, 18), (352, 58), (384, 18), RED), ((330, 18), (346, 44), (372, 18), BEIGE),
                       ((302, 88), (314, 50), (340, 18), AMBER)):
        p.cable(a, s, b, c)

    rack(p, 8, 54, 26, rng, lights)
    rack(p, 66, 54, 34, rng, lights)

    # ON AIR sign
    p.box(183, 14, 1, 11, INK)
    p.box(225, 14, 1, 11, INK)
    p.bevel(176, 24, 58, 19, INK, GREY, INK)
    p.box(178, 26, 54, 15, RED)
    p.box(178, 26, 54, 1, "#f2705a")
    p.centred(178, 54, 28, "ON AIR", BEIGE_LT, BOLD)

    # Pirate flag: a skull in headphones over crossed patch leads
    p.box(249, 23, 40, 34, INK)
    p.box(249, 23, 2, 2, AMBER)
    p.box(287, 23, 2, 2, AMBER)
    p.d.line((255, 40, 282, 53), fill=AMBER)
    p.d.line((282, 40, 255, 53), fill=RED)
    for x, y in ((253, 39), (281, 39), (253, 52), (281, 52)):
        p.box(x, y, 4, 3, BEIGE)
    p.d.arc((261, 25, 275, 40), 180, 360, fill=RED)
    stamp(p, 262, 28, SKULL, {"#": BEIGE_LT, "o": RED})

    # Desk: an old door on two filing cabinets
    for x in (134, 270):
        p.bevel(x, 98, 34, 32, BEIGE_DK, BEIGE, GREY)
        for y in (101, 111, 121):
            p.box(x + 3, y, 28, 8, GREY)
            p.box(x + 4, y + 1, 26, 6, BEIGE_DK)
            p.box(x + 13, y + 3, 8, 2, INK)
    p.box(128, 92, 184, 7, BROWN)
    p.box(128, 92, 184, 1, BROWN_LT)
    p.box(128, 98, 184, 1, BROWN_DK)
    p.box(132, 94, 3, 3, AMBER)

    # Decks and mixer
    deck(p, 138, 74, frame)
    deck(p, 213, 74, frame + 2)
    p.box(183, 75, 27, 13, GREY_DK)
    p.box(183, 75, 27, 1, GREY)
    p.box(183, 88, 27, 4, INK)
    for i in range(3):
        level = lights.randint(2, 6)
        for k in range(6):
            p.box(186 + i * 4, 83 - k, 2, 1, (RED if k == 5 else AMBER if k == 4 else GREEN) if k < level else INK)
    for i, lift in enumerate((2, 5)):
        p.box(200 + i * 5, 77, 1, 7, INK)
        p.box(199 + i * 5, 77 + lift, 3, 2, BEIGE_LT)
    p.box(188, 86, 17, 1, INK)
    p.box(196, 85, 3, 3, RED)
    # Microphone on a boom
    p.d.line((176, 91, 176, 58), fill=INK)
    p.d.line((176, 58, 192, 64), fill=INK)
    p.box(191, 62, 7, 5, BEIGE_DK)
    p.box(197, 62, 3, 5, INK)

    # CRT with a waveform
    p.bevel(262, 60, 38, 28, BEIGE, BEIGE_LT, BEIGE_DK)
    p.box(270, 88, 22, 4, BEIGE_DK)
    p.box(265, 63, 32, 20, INK)
    p.box(266, 64, 30, 18, NIGHT)
    for i in range(14):
        h = lights.randint(1, 7)
        p.box(267 + i * 2, 73 - h, 1, h * 2, AMBER)
    p.box(294, 85, 2, 1, GREEN)

    # Milk crate of records on the floor
    for i, c in enumerate((RED, BEIGE, AMBER, PETROL_HI, BEIGE_LT, RED, INK, AMBER, BEIGE, PETROL_HI)):
        p.box(196 + i * 4, 106 + (i % 3), 3, 14, c)
    p.box(193, 113, 46, 16, RED_DK)
    p.box(193, 113, 46, 2, RED)
    for x in range(197, 236, 7):
        p.box(x, 118, 4, 7, INK)

    # Patch rack and its spaghetti
    rack(p, 320, 58, 32, rng, lights)
    p.bevel(324, 52, 50, 24, GREY_DK, GREY, INK)
    for y in (56, 68):
        for x in range(328, 371, 5):
            p.box(x, y, 3, 3, INK)
    leads = random.Random(3)
    for i in range(8):
        a, b = 329 + i * 5, 329 + leads.randint(0, 8) * 5
        p.cable((a, 57), ((a + b) // 2 + leads.randint(-14, 14), 96), (b, 69), leads.choice([RED, AMBER, BEIGE, PETROL_HI]))
    p.box(328, 92, 42, 12, BEIGE_LT)
    p.centred(328, 42, 92, "do not", RED_DK)
    p.box(328, 102, 42, 8, BEIGE_LT)
    p.centred(328, 42, 99, "unplug", RED_DK)

    # Closet door, light showing underneath
    p.box(388, 28, 46, 101, INK)
    p.box(390, 30, 42, 97, BROWN)
    p.box(390, 30, 42, 1, BROWN_LT)
    for y, h in ((36, 36), (80, 40)):
        p.box(396, y, 30, h, BROWN_DK)
        p.box(397, y + 1, 29, h - 1, BROWN)
    p.box(393, 76, 3, 3, AMBER)
    p.box(390, 127, 42, 2, AMBER)
    return p.im


def save_scene():
    frames = [scene(i) for i in range(12)]
    # One shared palette keeps the frames from shimmering.
    pal = frames[0].quantize(64)
    frames = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    frames[0].save(OUT / "closet-still.png")
    frames[0].save(OUT / "closet.gif", save_all=True, append_images=frames[1:], duration=240, loop=0)


def save_tile():
    p = Pen(16, 16, DARK)
    for x, y in ((2, 2), (10, 10)):
        p.box(x, y, 4, 4, NIGHT)
        p.box(x + 1, y + 4, 3, 1, PETROL)
        p.box(x + 4, y + 1, 1, 3, PETROL)
    p.im.quantize(8).save(OUT / "tile-rack.png")


def save_icon():
    p = Pen(16, 16, INK)
    p.d.arc((1, 0, 14, 14), 180, 360, fill=RED)
    stamp(p, 1, 3, SKULL, {"#": BEIGE_LT, "o": RED})
    im = Image.new("RGB", (16, 16), INK)
    im.paste(p.im, (1, 0))
    im.resize((64, 64), Image.NEAREST).save(OUT / "icon.png")


def button(name, bg, hi, lo, top, bottom, fg, fg2, art=None):
    p = Pen(88, 31, INK)
    p.bevel(1, 1, 86, 29, bg, hi, lo)
    left = 26 if art else 2
    if art:
        art(p)
    p.centred(left, 86 - left, 4, top, fg, BOLD)
    p.centred(left, 86 - left, 14, bottom, fg2)
    p.im.quantize(32).save(OUT / f"btn-{name}.gif")


def save_buttons():
    def skull(p):
        p.box(4, 4, 23, 23, INK)
        p.d.arc((8, 5, 22, 20), 180, 360, fill=RED)
        stamp(p, 9, 9, SKULL, {"#": BEIGE_LT, "o": RED})

    def phones(p):
        p.d.arc((6, 6, 24, 26), 180, 360, fill=INK, width=2)
        p.box(5, 15, 5, 10, RED)
        p.box(21, 15, 5, 10, RED)

    def keycap(p):
        p.bevel(5, 5, 21, 21, BEIGE, BEIGE_LT, GREY)
        p.box(8, 7, 15, 14, BEIGE_LT)
        p.box(11, 13, 8, 1, INK)
        p.d.line((16, 10, 19, 13, 16, 16), fill=INK)
        p.box(21, 10, 1, 7, INK)

    def mute(p):
        p.box(6, 12, 5, 7, BEIGE_LT)
        p.d.polygon((11, 12, 17, 6, 17, 25, 11, 18), fill=BEIGE_LT)
        p.d.line((20, 12, 25, 19), fill=AMBER)
        p.d.line((25, 12, 20, 19), fill=AMBER)

    button("control-room", RED, "#f2705a", RED_DK, "Control", "Room", BEIGE_LT, BEIGE_LT, skull)
    button("headphones", AMBER, "#ffdc94", "#b0741a", "Use your", "headphones", INK, INK, phones)
    button("keyboard", BEIGE, BEIGE_LT, BEIGE_DK, "Keyboard", "friendly", INK, RED_DK, keycap)
    button("no-autoplay", PETROL, PETROL_HI, NIGHT, "Never", "autoplays", BEIGE_LT, AMBER, mute)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    save_scene()
    save_tile()
    save_icon()
    save_buttons()
