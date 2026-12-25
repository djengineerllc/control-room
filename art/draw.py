"""Draws the site's pixel art. Needs Python 3 with Pillow and fontTools[woff].

    python3 art/draw.py

Writes into src/assets/img. The output is committed, so the site build
does not need Python.
"""
import io
import math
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


def button(name, bg, hi, lo, top, bottom, fg, fg2, art=None, fonts=(BOLD, FONT)):
    p = Pen(88, 31, INK)
    p.bevel(1, 1, 86, 29, bg, hi, lo)
    left = 26 if art else 2
    if art:
        art(p)
    p.centred(left, 86 - left, 4, top, fg, fonts[0])
    p.centred(left, 86 - left, 14, bottom, fg2, fonts[1])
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

    # Browser badges. The pictures are puns on the names, not the real logos.
    def bumper(p):
        p.box(4, 4, 23, 23, NIGHT)
        p.box(5, 11, 21, 2, BEIGE_LT)
        p.box(4, 13, 23, 3, "#c9d3d6")
        p.box(4, 16, 23, 2, GREY)
        p.box(5, 18, 21, 1, BEIGE_LT)
        for x in (8, 20):
            p.box(x, 9, 3, 12, "#c9d3d6")
            p.box(x, 9, 1, 12, "#ffffff")
        for x, y in ((14, 7), (23, 6)):
            p.box(x - 2, y, 5, 1, "#ffffff")
            p.box(x, y - 2, 1, 5, "#ffffff")

    def campfire(p):
        p.box(4, 4, 23, 23, INK)
        p.d.polygon((8, 22, 8, 15, 11, 17, 12, 10, 15, 13, 16, 5, 20, 12, 21, 10, 23, 16, 22, 22), fill=RED)
        p.d.polygon((11, 22, 11, 18, 14, 19, 16, 11, 19, 18, 20, 22), fill=AMBER)
        p.box(14, 19, 3, 4, BEIGE_LT)
        p.d.line((7, 25, 23, 22), fill=BROWN_LT, width=2)
        p.d.line((7, 22, 23, 25), fill=BROWN, width=2)

    def cliff(p):
        p.box(4, 4, 23, 23, PETROL_HI)
        p.box(4, 22, 23, 5, NIGHT)
        for x in range(5, 27, 4):
            p.box(x, 23, 2, 1, BEIGE_LT)
        p.d.polygon((4, 14, 17, 14, 14, 18, 15, 22, 12, 26, 4, 26), fill=BROWN)
        p.box(4, 13, 14, 2, GREEN)
        # A visitor in headphones, right at the edge
        p.box(14, 5, 3, 3, BEIGE_LT)
        p.box(13, 5, 1, 3, RED)
        p.box(14, 8, 3, 3, RED_DK)
        p.box(14, 11, 1, 2, INK)
        p.box(16, 11, 1, 2, INK)

    # Phill's other places. Drawn from scratch, not the sites' own logos.
    def globe(p):
        p.box(4, 4, 23, 23, NIGHT)
        p.d.ellipse((6, 6, 24, 24), fill=PETROL_HI, outline=BEIGE_LT)
        p.d.ellipse((11, 6, 19, 24), outline=BEIGE_LT)
        p.box(7, 15, 17, 1, BEIGE_LT)
        p.box(15, 7, 1, 17, BEIGE_LT)

    def meter(p):
        p.box(4, 4, 19, 23, INK)
        for i, h in enumerate((8, 15, 18, 11)):
            for y in range(0, h, 3):
                p.box(6 + i * 4, 24 - y, 3, 2, RED if y > 12 else AMBER if y > 8 else GREEN)

    def telly(p):
        p.d.line((15, 9, 10, 4), fill=INK)
        p.d.line((15, 9, 20, 4), fill=INK)
        p.bevel(5, 9, 21, 17, BROWN, BROWN_LT, BROWN_DK)
        for i, c in enumerate((BEIGE_LT, AMBER, GREEN, RED, PETROL_HI)):
            p.box(7 + i * 3, 11, 3, 12, c)
        p.box(23, 12, 2, 2, BEIGE_LT)
        p.box(23, 16, 2, 2, BEIGE_LT)

    # Two halves of two records, one from each corner of the ring
    def versus(p):
        p.box(4, 4, 23, 23, INK)
        for box, start, end, c in (((5, 4, 23, 22), 90, 270, RED), ((7, 8, 25, 26), 270, 90, "#5b7cf5")):
            for inset in (0, 3, 6):
                x0, y0, x1, y1 = box
                p.d.arc((x0 + inset, y0 + inset, x1 - inset, y1 - inset), start, end, fill=c, width=2)
        p.box(14, 13, 3, 5, BEIGE_LT)

    button("mixphoria", "#2747d6", "#7d95f7", "#14246e", "MixPhoria", "battles", BEIGE_LT, AMBER, versus, (FONT, FONT))
    button("djengr", PETROL, PETROL_HI, NIGHT, "djengr", ".com", AMBER, BEIGE_LT, globe)
    button("soundcloud", AMBER, "#ffdc94", "#b0741a", "Hear me on", "SoundCloud", INK, INK, meter, (FONT, FONT))
    button("youtube", BEIGE, BEIGE_LT, BEIGE_DK, "Watch on", "YouTube", INK, RED_DK, telly, (FONT, BOLD))
    button("chrome", BEIGE_DK, BEIGE_LT, GREY, "Best in", "Chrome", INK, INK, bumper, (FONT, BOLD))
    button("firefox", RED_DK, RED, "#46100a", "Best in", "Firefox", BEIGE_LT, AMBER, campfire, (FONT, BOLD))
    button("edge", PETROL, PETROL_HI, NIGHT, "Best in", "Edge", AMBER, BEIGE_LT, cliff, (FONT, BOLD))
    button("control-room", RED, "#f2705a", RED_DK, "Control", "Room", BEIGE_LT, BEIGE_LT, skull)
    button("headphones", AMBER, "#ffdc94", "#b0741a", "Use your", "headphones", INK, INK, phones)
    button("keyboard", BEIGE, BEIGE_LT, BEIGE_DK, "Keyboard", "friendly", INK, RED_DK, keycap)
    button("no-autoplay", PETROL, PETROL_HI, NIGHT, "Never", "autoplays", BEIGE_LT, AMBER, mute)


def turntable():
    """The deck seen from above. Record and arm are separate, so they can move."""
    p = Pen(140, 116, GREY_DK)
    p.bevel(0, 0, 140, 116, GREY_DK, GREY, INK)
    # Arm base, start button, pitch fader
    p.d.ellipse((110, 10, 130, 30), fill=INK)
    p.d.ellipse((112, 12, 128, 28), fill=GREY)
    p.bevel(110, 98, 14, 11, BEIGE, BEIGE_LT, BEIGE_DK)
    p.box(115, 102, 4, 3, RED)
    p.box(130, 66, 2, 40, INK)
    for y in range(66, 107, 8):
        p.box(134, y, 2, 1, BEIGE_DK)
    p.bevel(126, 84, 10, 5, BEIGE, BEIGE_LT, BEIGE_DK)
    p.im.quantize(16).save(OUT / "turntable.png")


RECORD_FRAMES = 8


def record(name, colour, light):
    """A strip of one full turn. Only the label and the platter's dots move."""
    strip = Image.new("RGB", (100 * RECORD_FRAMES, 100))
    for f in range(RECORD_FRAMES):
        p = Pen(100, 100, GREY_DK)
        p.d.ellipse((0, 0, 99, 99), fill=GREY)
        turn = f * math.tau / RECORD_FRAMES
        for i in range(36):
            # A nudge of 1/8 of the dot spacing per frame keeps the loop seamless
            a = (i + f / RECORD_FRAMES) * math.tau / 36
            p.box(round(49 + 47.5 * math.cos(a)), round(49 + 47.5 * math.sin(a)), 2, 2, BEIGE_LT)
        p.d.ellipse((5, 5, 94, 94), fill=INK)
        for r in (41, 36, 31, 26, 21):
            p.d.ellipse((50 - r, 50 - r, 49 + r, 49 + r), outline=GREY_DK)
        # Shine stays put while the record turns under it
        for start in (205, 25):
            for r in range(20, 44, 2):
                p.d.arc((50 - r, 50 - r, 49 + r, 49 + r), start, start + 16, fill=GREY)
        p.d.ellipse((33, 33, 66, 66), fill=colour)
        for k in range(2):
            a = turn + k * math.pi
            p.d.line((49.5 + 5 * math.cos(a), 49.5 + 5 * math.sin(a), 49.5 + 14 * math.cos(a), 49.5 + 14 * math.sin(a)),
                     fill=light if k else INK, width=3)
        p.d.ellipse((46, 46, 53, 53), fill=BEIGE_LT)
        p.box(49, 49, 2, 2, INK)
        strip.paste(p.im, (100 * f, 0))
    strip.quantize(16).save(OUT / f"record-{name}.png")


ARM_STEPS = 16


def tonearm():
    """Frame 0 is the arm at rest; the others go from the outer groove inwards."""
    px, py, cx, cy, length = 120, 20, 56, 58, 74
    reach = math.hypot(px - cx, py - cy)
    to_centre = math.atan2(cy - py, cx - px)
    angles = [math.radians(93)]
    for i in range(ARM_STEPS):
        d = 43 - (43 - 19) * i / (ARM_STEPS - 1)
        angles.append(to_centre - math.acos((reach ** 2 + length ** 2 - d ** 2) / (2 * reach * length)))
    strip = Image.new("RGBA", (140 * len(angles), 116))
    for i, a in enumerate(angles):
        im = Image.new("RGBA", (140, 116))
        d = ImageDraw.Draw(im)

        def at(n):
            return px + n * math.cos(a), py + n * math.sin(a)

        d.line((*at(-13), *at(-4)), fill=INK, width=9)
        d.line((*at(-12), *at(-6)), fill=BEIGE_DK, width=6)
        d.line((*at(0), *at(length - 6)), fill=INK, width=4)
        d.line((*at(0), *at(length - 6)), fill=BEIGE_LT, width=2)
        d.line((*at(length - 9), *at(length + 2)), fill=INK, width=8)
        d.line((*at(length - 8), *at(length + 1)), fill=RED, width=5)
        d.ellipse((px - 4, py - 4, px + 3, py + 3), fill=BEIGE, outline=INK)
        strip.paste(im, (140 * i, 0))
    strip.save(OUT / "tonearm.png", optimize=True)


def save_signs():
    # Flashing "New!" burst
    frames = []
    for bg, fg in ((AMBER, RED_DK), (RED, BEIGE_LT)):
        p = Pen(48, 24, BEIGE)
        pts = []
        for i in range(32):
            r = 1 if i % 2 else .74
            a = i * math.tau / 32
            pts.append((round(23.5 + 23 * r * math.cos(a)), round(11.5 + 11 * r * math.sin(a))))
        p.d.polygon(pts, fill=bg)
        p.centred(1, 47, 6, "New!", fg, BOLD)
        frames.append(p.im)
    both = Image.new("RGB", (48, 48))
    both.paste(frames[0], (0, 0))
    both.paste(frames[1], (0, 24))
    pal = both.quantize(8)
    frames = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    frames[0].save(OUT / "new-still.png")
    frames[0].save(OUT / "new.gif", save_all=True, append_images=frames[1:], duration=700, loop=0)

    # Hazard tape for unfinished parts
    p = Pen(16, 8, AMBER)
    for y in range(8):
        for x in range(16):
            if (x + y) % 16 < 8:
                p.box(x, y, 1, 1, INK)
    p.im.quantize(4).save(OUT / "tape.png")


def save_award():
    # A web award the station gave itself
    gold, gold_hi, gold_lo = "#e0a526", "#ffe08a", "#8a5a12"
    p = Pen(120, 90, INK)
    p.bevel(1, 1, 118, 88, gold, gold_hi, gold_lo)
    p.bevel(5, 5, 110, 80, INK, gold_lo, gold_hi)
    # Laurels either side of a gold record
    for side in (-1, 1):
        for i in range(7):
            a = math.radians(65 - i * 21)
            x, y = 60 + side * 34 * math.cos(a), 33 + 25 * math.sin(a)
            p.d.ellipse((x - 3, y - 2, x + 3, y + 2), fill=gold if i % 2 else gold_hi)
    p.d.ellipse((38, 11, 82, 55), fill=gold)
    for r in (19, 16):
        p.d.ellipse((60 - r, 33 - r, 60 + r, 33 + r), outline=gold_lo)
    p.d.ellipse((47, 20, 73, 46), fill=RED)
    one = Image.new("1", (14, 9))
    d = ImageDraw.Draw(one)
    d.fontmode = "1"
    d.text((0, -1), "#1", fill=1, font=BOLD)
    one = one.crop(one.getbbox())
    p.im.paste(BEIGE_LT, (61 - one.width // 2, 33 - one.height // 2), one)
    p.centred(5, 110, 57, "#1 Booth Site", gold_hi, BOLD)
    p.centred(5, 110, 69, "Closet Web Awards", BEIGE)
    p.im.quantize(32).save(OUT / "award.png")


def save_phone():
    """The studio phone. It shakes and flashes while it rings, then rests."""
    frames = []
    for shake in (-1, 1, -1, 1, 0, 0, 0, 0):
        ringing = shake != 0
        p = Pen(140, 92, NIGHT)
        for y in range(6, 70, 10):
            p.box(0, y, 140, 1, DARK)
        for x in range(9, 140, 14):
            p.box(x, 0, 1, 70, DARK)
        p.box(0, 70, 140, 22, BROWN)
        p.box(0, 70, 140, 2, BROWN_LT)
        p.box(0, 82, 140, 1, BROWN_DK)

        # Line lamp on the wall
        p.bevel(60, 8, 20, 12, GREY_DK, GREY, INK)
        p.box(64, 11, 12, 6, RED if ringing else "#4a1610")

        # Pad of requests, with a pencil
        p.box(97, 46, 34, 36, BEIGE_DK)
        p.box(95, 44, 34, 36, BEIGE_LT)
        p.box(95, 44, 34, 6, RED_DK)
        for i, w in enumerate((24, 18, 26, 14)):
            p.box(99, 55 + i * 6, w, 1, GREY)
        p.d.line((104, 84, 128, 74), fill=AMBER, width=3)
        p.box(102, 84, 2, 2, INK)

        # The phone
        cx = 46
        p.d.polygon((cx - 20, 48, cx + 20, 48, cx + 32, 80, cx - 32, 80), fill=RED, outline=INK)
        p.box(cx - 31, 77, 63, 3, RED_DK)
        p.d.ellipse((cx - 14, 50, cx + 14, 76), fill=BEIGE_LT, outline=INK)
        for i in range(9):
            a = math.radians(-60 + i * 36)
            p.box(round(cx - 1 + 9 * math.cos(a)), round(62 + 9 * math.sin(a)), 3, 3, INK)
        p.d.ellipse((cx - 4, 59, cx + 4, 67), fill=AMBER)
        hx, hy = cx + shake, 36 - (3 if ringing else 0)
        p.box(cx - 14, 43, 5, 6, INK)
        p.box(cx + 10, 43, 5, 6, INK)
        p.box(hx - 27, hy, 55, 8, INK)
        p.box(hx - 26, hy + 1, 53, 6, RED)
        p.box(hx - 26, hy + 1, 53, 1, "#f2705a")
        for x in (hx - 31, hx + 18):
            p.box(x, hy, 14, 14, INK)
            p.box(x + 1, hy + 1, 12, 12, RED)
            p.box(x + 1, hy + 10, 12, 3, RED_DK)
        if ringing:
            for side in (-1, 1):
                for r in (7, 13):
                    x = cx + side * (30 + r)
                    p.d.line((x, 30 - r // 2, x + side * 3, 25 - r // 2), fill=AMBER, width=2)
                    p.d.line((x, 44, x + side * 4, 44), fill=AMBER, width=2)
        frames.append(p.im)
    pal = frames[0].quantize(32)
    frames = [im.quantize(palette=pal, dither=Image.Dither.NONE) for im in frames]
    frames[0].save(OUT / "phone-still.png")
    frames[0].save(OUT / "phone.gif", save_all=True, append_images=frames[1:],
                   duration=[110, 110, 110, 110, 500, 500, 500, 500], loop=0)


def save_guestbook():
    """The guestbook on its desk, under a wall of cards from listeners."""
    frames = []
    for lit in (True, False):
        p = Pen(140, 92, NIGHT)
        for y in range(6, 66, 10):
            p.box(0, y, 140, 1, DARK)
        for x in range(9, 140, 14):
            p.box(x, 0, 1, 66, DARK)
        p.box(0, 66, 140, 26, BROWN)
        p.box(0, 66, 140, 2, BROWN_LT)
        p.box(0, 84, 140, 1, BROWN_DK)

        # Cards pinned to the wall
        for x, y, c, stripe in ((6, 7, BEIGE_LT, RED), (39, 12, BEIGE, PETROL_HI), (72, 6, BEIGE_LT, AMBER)):
            p.box(x + 1, y + 1, 28, 19, INK)
            p.box(x, y, 28, 19, c)
            p.box(x, y + 13, 28, 3, stripe)
            for i, w in enumerate((14, 11)):
                p.box(x + 3, y + 5 + i * 3, w, 1, GREY)
            p.box(x + 21, y + 4, 4, 5, stripe)
            p.box(x + 13, y - 1, 3, 3, RED)

        # A little radio, tuned in
        p.d.line((130, 40, 137, 12), fill=GREY)
        p.box(136, 10, 3, 3, RED if lit else "#4a1610")
        p.bevel(105, 40, 30, 27, RED_DK, RED, INK)
        p.box(108, 43, 24, 7, INK)
        for x in range(110, 131, 3):
            p.box(x, 45, 1, 2, AMBER)
        p.box(120 if lit else 121, 44, 1, 5, RED)
        for y in range(53, 64, 2):
            p.box(108, y, 15, 1, INK)
        p.box(126, 54, 5, 5, BEIGE)
        p.box(128, 54, 1, 2, INK)

        # The open book
        p.d.polygon((13, 45, 93, 45, 101, 84, 5, 84), fill=RED_DK, outline=INK)
        p.d.polygon((17, 43, 52, 46, 52, 82, 9, 80), fill=BEIGE_LT, outline=BEIGE_DK)
        p.d.polygon((89, 43, 54, 46, 54, 82, 97, 80), fill=BEIGE_LT, outline=BEIGE_DK)
        p.box(52, 45, 3, 39, BEIGE_DK)
        p.d.polygon((56, 82, 62, 82, 62, 90, 59, 87, 56, 90), fill=RED)
        rng = random.Random(1997)
        for i in range(5):
            y = 51 + i * 6
            inset = 18 - i
            x = inset
            while x < 46:
                w = rng.randint(2, 7)
                p.box(x, y + rng.randint(0, 1), min(w, 48 - x), 1, PETROL)
                x += w + 2
            if i < 2:
                p.box(59, y, 21 - i * 6, 1, PETROL)
            p.box(58, y + 3, 32 + i, 1, BEIGE)
        # The pen, resting where the next name goes
        p.d.line((76, 65, 96, 50), fill=INK, width=4)
        p.d.line((77, 64, 95, 51), fill=AMBER, width=2)
        p.box(74, 65, 3, 2, INK)
        frames.append(p.im)
    pal = frames[0].quantize(32)
    frames = [im.quantize(palette=pal, dither=Image.Dither.NONE) for im in frames]
    frames[0].save(OUT / "guestbook-still.png")
    frames[0].save(OUT / "guestbook.gif", save_all=True, append_images=frames[1:], duration=900, loop=0)


def save_patchbay():
    """A patch bay with cables looping between its sockets."""
    frames = []
    for frame in range(4):
        p = Pen(140, 92, NIGHT)
        p.bevel(0, 0, 8, 92, GREY_DK, GREY, INK)
        p.bevel(132, 0, 8, 92, GREY_DK, GREY, INK)
        for y in range(5, 92, 11):
            p.box(3, y, 2, 3, INK)
            p.box(135, y, 2, 3, INK)
        sockets = {}
        for row, (top, face, hi, lo) in enumerate(((3, BEIGE, BEIGE_LT, BEIGE_DK), (32, PETROL, PETROL_HI, INK),
                                                   (61, BEIGE, BEIGE_LT, BEIGE_DK))):
            p.bevel(8, top, 124, 27, face, hi, lo)
            for col in range(8):
                x, y = 20 + col * 14, top + 16
                p.box(x - 4, top + 4, 7, 3, BEIGE_LT if row == 1 else GREY)
                p.d.ellipse((x - 4, y - 4, x + 4, y + 4), fill=GREY, outline=INK)
                p.d.ellipse((x - 2, y - 2, x + 2, y + 2), fill=INK)
                sockets[row, col] = (x, y)
            for i in range(2):
                lit = (frame + row + i * 2) % 4 < 2
                p.box(125, top + 11 + i * 7, 4, 3, (GREEN if i else AMBER) if lit else INK)
        for a, b, sag, colour, edge in (((0, 0), (1, 3), 74, RED, RED_DK), ((0, 5), (2, 1), 96, AMBER, "#b0741a"),
                                        ((0, 2), (0, 6), 58, GREEN, "#23703a"), ((1, 5), (2, 6), 88, RED, RED_DK)):
            a, b = sockets[a], sockets[b]
            middle = ((a[0] + b[0]) // 2, sag)
            for dy, c in ((3, INK), (2, edge), (1, colour), (0, colour)):
                p.cable((a[0], a[1] + dy), (middle[0], sag + dy), (b[0], b[1] + dy), c)
            for x, y in (a, b):
                p.box(x - 3, y - 3, 7, 7, INK)
                p.box(x - 2, y - 2, 5, 5, colour)
                p.box(x - 2, y - 2, 2, 2, BEIGE_LT)
        frames.append(p.im)
    pal = frames[0].quantize(32)
    frames = [im.quantize(palette=pal, dither=Image.Dither.NONE) for im in frames]
    frames[0].save(OUT / "patchbay-still.png")
    frames[0].save(OUT / "patchbay.gif", save_all=True, append_images=frames[1:], duration=600, loop=0)


def sleeve_1762():
    """Sleeve for Server 1762 (Throne Mix): a throne built from servers."""
    p = Pen(100, 100, RED_DK)
    for i in range(0, 360, 20):
        p.d.pieslice((-60, -70, 160, 150), i, i + 10, fill="#8f2215")
    # Back of the throne, with a crown on top
    p.bevel(32, 26, 36, 42, GREY_DK, GREY, INK)
    p.d.polygon((36, 24, 36, 12, 43, 18, 50, 9, 57, 18, 64, 12, 64, 24), fill=AMBER)
    for x in (36, 50, 64):
        p.box(x - 1, 21, 3, 2, RED)
    for y in range(29, 62, 8):
        p.bevel(35, y, 30, 7, INK, GREY, INK)
        for i, c in enumerate((GREEN, GREEN, AMBER)):
            p.box(53 + i * 4, y + 3, 2, 2, c)
        p.box(38, y + 3, 9, 1, PETROL_HI)
    # Arms and seat
    for x in (22, 66):
        p.bevel(x, 50, 12, 26, BEIGE, BEIGE_LT, BEIGE_DK)
        for y in range(56, 74, 4):
            p.box(x + 3, y, 6, 1, GREY)
    p.bevel(32, 62, 36, 8, RED, "#f2705a", INK)
    p.bevel(32, 70, 36, 6, GREY_DK, GREY, INK)
    p.box(0, 78, 100, 22, INK)
    p.box(0, 78, 100, 1, AMBER)
    p.centred(0, 100, 79, "Server 1762", AMBER, BOLD)
    p.centred(0, 100, 88, "Throne Mix", BEIGE_LT)
    p.im.quantize(32).save(OUT / "sleeve-server-1762-throne-mix.png")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    save_scene()
    save_tile()
    save_icon()
    save_buttons()
    turntable()
    record("amber", AMBER, BEIGE_LT)
    record("red", RED, BEIGE_LT)
    record("petrol", PETROL_HI, BEIGE_LT)
    tonearm()
    save_signs()
    save_award()
    save_phone()
    save_guestbook()
    save_patchbay()
    sleeve_1762()
