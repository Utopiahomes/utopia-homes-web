"""Draws the Story section's built-in art (Ray, 2026-11-30): silhouettes that the page paints in a
colour and lays across a scene's lower edge, so the next scene grows out of them ("sections that cut
into each other along a silhouette instead of a straight line").

Each piece is 1600 x 600 with a solid base along the bottom, drawn in black: the page only uses its
shape (a CSS mask), never its colour. Original drawings in the spirit of the Utopia site's artist,
not copies of his art. Run: python scripts/story-art.py  (writes apps/web/public/story/*.svg)
"""

from __future__ import annotations

import math
import random
from pathlib import Path

W, H = 1600, 600
OUT = Path(__file__).resolve().parent.parent / "apps" / "web" / "public" / "story"


def n(value: float) -> str:
    return f"{value:.1f}".rstrip("0").rstrip(".")


def poly(points: list[tuple[float, float]]) -> str:
    return '<polygon points="' + " ".join(f"{n(x)},{n(y)}" for x, y in points) + '"/>'


def rect(x: float, y: float, w: float, h: float) -> str:
    return f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}"/>'


def circle(x: float, y: float, r: float) -> str:
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}"/>'


def stroke(points: list[tuple[float, float]], width: float) -> str:
    d = "M" + " L".join(f"{n(x)} {n(y)}" for x, y in points)
    return f'<path d="{d}" fill="none" stroke="#000" stroke-width="{n(width)}" stroke-linecap="round" stroke-linejoin="round"/>'


def svg(parts: list[str]) -> str:
    body = "".join(parts)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><g fill="#000">{body}</g></svg>\n'


def tower(rng: random.Random, x: float, w: float, top: float, tall: bool) -> list[str]:
    """One tower from the ground up to `top`, with setbacks, a crown, a spire or an antenna."""
    parts = [rect(x, top, w, H - top)]
    y, width, left = top, w, x
    for _ in range(rng.choice([0, 1, 1, 2, 3]) if tall else rng.choice([0, 0, 1])):
        inset = width * rng.uniform(0.1, 0.2)
        step = rng.uniform(18, 46)
        left, width, y = left + inset, width - 2 * inset, y - step
        parts.append(rect(left, y, width, step + 1))
    crown = rng.random()
    middle = left + width / 2
    if crown < 0.08 and not tall:
        parts.append(poly([(left, y + 1), (middle, y - width * rng.uniform(0.35, 0.6)), (left + width, y + 1)]))
    elif crown < 0.42 and tall:
        spire = rng.uniform(60, 130)
        parts.append(poly([(middle - width * 0.09, y + 1), (middle, y - spire), (middle + width * 0.09, y + 1)]))
    elif crown < 0.62:
        parts.append(rect(middle - 2.5, y - rng.uniform(26, 70), 5, rng.uniform(26, 70) + 1))
    elif crown < 0.72:
        # A slanted roof, like a modern tower's cut top.
        rise = width * rng.uniform(0.25, 0.6)
        parts.append(poly([(left, y + 1), (left, y - rise), (left + width, y + 1)]) if rng.random() < 0.5 else poly([(left, y + 1), (left + width, y - rise), (left + width, y + 1)]))
    return parts


def skyline_far(rng: random.Random) -> list[str]:
    """The titans' city, far off: a dense wall of towers, a few far taller than the rest."""
    parts: list[str] = [rect(0, H - 40, W, 40)]
    x = -20.0
    count = 0
    while x < W:
        w = rng.uniform(44, 124)
        tall = count % rng.choice([4, 5, 6]) == 0
        height = rng.uniform(420, 540) if tall else rng.uniform(190, 400)
        parts += tower(rng, x, w, H - height, tall)
        # Always overlap a little: towers meeting edge to edge leave hairline seams.
        x += w - rng.uniform(2, 16)
        count += 1
    return parts


def windowed(x: float, y: float, w: float, h: float, cell_w: float, cell_h: float, gap_x: float, gap_y: float, slant: tuple[float, float] | None = None) -> str:
    """A tower (a rectangle, or with `slant` a roof cut up to that corner) with rows of window holes."""
    if slant:
        outline = f"M{n(x)} {n(y + h)} L{n(x)} {n(y)} L{n(slant[0])} {n(slant[1])} L{n(slant[0])} {n(y + h)} Z"
    else:
        outline = f"M{n(x)} {n(y)} h{n(w)} v{n(h)} h{n(-w)} Z"
    holes = []
    margin = 22
    row = y + 34
    while row + cell_h < y + h - 60:
        col = x + margin
        while col + cell_w <= x + w - margin:
            holes.append(f"M{n(col)} {n(row)} h{n(cell_w)} v{n(cell_h)} h{n(-cell_w)} Z")
            col += cell_w + gap_x - cell_w * 0.5
        row += cell_h + gap_y
    return f'<path fill-rule="evenodd" d="{outline} {" ".join(holes)}"/>'


def skyline_near(rng: random.Random) -> list[str]:
    """Close-up towers framing the screen at both sides, low roofs between them, so the words in the
    middle stay readable while the towers stand over them."""
    parts: list[str] = [rect(0, H - 34, W, 34)]
    # Left: a huge tower running off the top, and a shorter one with a slanted cut. Windows are holes
    # cut in each tower (the scene behind shows through), so they read as buildings, not panels.
    parts.append(windowed(-10, 0, 250, H, 26, 30, 40, 18))
    parts.append(rect(28, -40, 170, 60))
    parts.append(windowed(232, 150, 164, H - 150, 22, 26, 34, 14, slant=(396, 60)))
    parts.append(rect(300, 40, 5, 60))
    # Right: a stepped crown, and a giant at the edge.
    parts += [windowed(1178, 120, 172, H - 120, 20, 24, 30, 14), rect(1200, 86, 128, 40), rect(1226, 52, 76, 40), rect(1261, -10, 6, 70)]
    parts.append(windowed(1340, -10, 270, H + 10, 26, 30, 40, 18))
    # Between them, low roofs: shops, houses, water towers.
    x = 396.0
    while x < 1178:
        w = rng.uniform(48, 120)
        top = H - rng.uniform(46, 118)
        parts.append(rect(x, top, w, H - top))
        if rng.random() < 0.35:
            parts.append(poly([(x, top + 1), (x + w / 2, top - w * 0.32), (x + w, top + 1)]))
        if rng.random() < 0.14:
            # A water tower on legs.
            cx = x + w / 2
            parts += [rect(cx - 16, top - 46, 32, 26), poly([(cx - 18, top - 46), (cx, top - 62), (cx + 18, top - 46)]), stroke([(cx - 12, top - 20), (cx - 14, top)], 3), stroke([(cx + 12, top - 20), (cx + 14, top)], 3)]
        x += w + rng.uniform(-6, 2)
    return parts


def figure(rng: random.Random, x: float, scale: float, reach: float, ground: float = H) -> list[str]:
    """A person seen from behind, arms raised, holding something up. `reach` is how high the hands go
    (px above the ground)."""
    s = scale
    # Arms about 2.5 head-heights long: longer read as sticks, not people.
    shoulder = ground - reach + rng.uniform(112, 126) * s
    head_r = rng.uniform(19, 22) * s
    head_y = shoulder - head_r - 12 * s
    half = rng.uniform(32, 38) * s
    parts = [
        # Torso: rounded shoulders down to the ground (the crowd's bodies make one solid base).
        f'<path d="M{n(x - half - 8 * s)} {n(ground)} L{n(x - half)} {n(shoulder + 18 * s)} Q{n(x - half)} {n(shoulder)} {n(x - half + 14 * s)} {n(shoulder - 2 * s)} '
        f'L{n(x + half - 14 * s)} {n(shoulder - 2 * s)} Q{n(x + half)} {n(shoulder)} {n(x + half)} {n(shoulder + 18 * s)} L{n(x + half + 8 * s)} {n(ground)} Z"/>',
        rect(x - 7 * s, head_y + head_r * 0.6, 14 * s, 16 * s),
        circle(x, head_y, head_r),
    ]
    if rng.random() < 0.38:
        # A hard hat: dome and brim.
        parts.append(f'<path d="M{n(x - head_r * 1.08)} {n(head_y - head_r * 0.05)} A{n(head_r * 1.08)} {n(head_r * 1.12)} 0 0 1 {n(x + head_r * 1.08)} {n(head_y - head_r * 0.05)} Z"/>')
        parts.append(rect(x - head_r * 1.45, head_y - head_r * 0.12, head_r * 2.9, 4.5 * s))
    both = rng.random() < 0.84
    for side in (-1, 1):
        raised = both or side == rng.choice([-1, 1])
        sx, sy = x + side * (half - 9 * s), shoulder + 9 * s
        if raised:
            hand_y = ground - reach + rng.uniform(-12, 12) * s
            spread = rng.uniform(4, 34) * s
            hx = sx + side * spread
            ex = sx + side * (spread * 0.5 + rng.uniform(4, 18) * s)
            ey = sy - (sy - hand_y) * rng.uniform(0.42, 0.55)
            parts.append(stroke([(sx, sy), (ex, ey), (hx, hand_y + 10 * s)], rng.uniform(13, 16) * s))
            # An open hand pressing up: palm and fingers.
            parts.append(circle(hx, hand_y + 6 * s, 8.5 * s))
            for angle in (-24, -8, 8, 24):
                a = math.radians(angle + side * 4)
                length = rng.uniform(11, 15) * s
                parts.append(stroke([(hx + math.sin(a) * 5 * s, hand_y + 2 * s), (hx + math.sin(a) * (5 * s + length), hand_y - math.cos(a) * length)], 4.6 * s))
        else:
            parts.append(stroke([(sx, sy), (sx + side * 12 * s, sy + 70 * s), (sx + side * 8 * s, sy + 140 * s)], 14 * s))
    return parts


def crowd(rng: random.Random) -> list[str]:
    """The many: shoulder to shoulder, every hand raised, holding the next scene up."""
    # The solid base reaches up past where bodies meet: gaps between them showed as specks.
    parts: list[str] = [rect(0, H - 150, W, 150)]
    # A back row, smaller, then the front row over it.
    # Few and big enough to read as people (the first try, 60 small figures, read as grass).
    # The back row reaches a little lower, so the front row's hands draw the edge.
    for scale, step, low, high in ((1.3, (66, 80), 360, 420), (1.75, (66, 78), 410, 500)):
        x = rng.uniform(-30, 0)
        while x < W + 40:
            parts += figure(rng, x, scale, rng.uniform(low, high))
            x += rng.uniform(*step) * scale
    return parts


def hands(rng: random.Random) -> list[str]:
    """Raised hands: everyone with a say."""
    parts: list[str] = [rect(0, H - 70, W, 70)]
    for scale, step, low, high in ((0.8, (54, 76), 300, 420), (1.0, (64, 92), 190, 360)):
        x = rng.uniform(-20, 20)
        while x < W + 40:
            s = scale
            tilt = math.radians(rng.uniform(-13, 13))
            length = rng.uniform(low, high)
            wx, wy = x + math.sin(tilt) * length, H - math.cos(tilt) * length
            parts.append(stroke([(x - math.sin(tilt) * 40, H + 40), (wx, wy)], rng.uniform(30, 38) * s))
            # Palm, four fingers and a thumb, turned with the arm.
            def at(dx: float, dy: float) -> tuple[float, float]:
                return (wx + dx * math.cos(tilt) - dy * math.sin(tilt), wy + dx * math.sin(tilt) + dy * math.cos(tilt))
            palm = [at(-23 * s, 4 * s), at(-24 * s, -38 * s), at(24 * s, -38 * s), at(23 * s, 4 * s)]
            parts.append(poly(palm))
            for i, dx in enumerate((-17, -6, 6, 17)):
                reach = (40, 50, 47, 36)[i] * s * rng.uniform(0.92, 1.06)
                fan = math.radians((-7, -2, 2, 7)[i])
                start = at(dx * s, -34 * s)
                tip = at(dx * s + math.sin(fan) * reach, -34 * s - math.cos(fan) * reach)
                parts.append(stroke([start, tip], 11.5 * s))
            side = rng.choice([-1, 1])
            parts.append(stroke([at(side * 20 * s, -6 * s), at(side * 42 * s, -36 * s)], 12 * s))
            x += rng.uniform(*step) * s
    return parts


def neighborhood(rng: random.Random) -> list[str]:
    """What the many build when they own it: a low, mixed town of houses, workshops, trees, gardens
    on the roofs and a couple of wind turbines."""
    parts: list[str] = [rect(0, H - 36, W, 36)]
    x = -10.0
    while x < W:
        kind = rng.random()
        if kind < 0.42:
            w = rng.uniform(70, 130)
            top = H - rng.uniform(70, 120)
            parts += [rect(x, top, w, H - top), poly([(x - 6, top + 1), (x + w / 2, top - w * rng.uniform(0.32, 0.5)), (x + w + 6, top + 1)])]
            if rng.random() < 0.5:
                parts.append(rect(x + w * 0.7, top - w * 0.4, 12, w * 0.32))
        elif kind < 0.7:
            w = rng.uniform(70, 120)
            top = H - rng.uniform(170, 300)
            parts.append(rect(x, top, w, H - top))
            # A roof garden: bushes along the top.
            bx = x + 6
            while bx < x + w - 6:
                r = rng.uniform(7, 15)
                parts.append(circle(bx + r, top - r * 0.55, r))
                bx += r * rng.uniform(1.2, 1.8)
        elif kind < 0.9:
            # A tree.
            w = rng.uniform(40, 70)
            trunk = rng.uniform(40, 80)
            cx = x + w / 2
            parts.append(rect(cx - 4, H - trunk - 30, 8, trunk + 30))
            for _ in range(5):
                parts.append(circle(cx + rng.uniform(-w * 0.32, w * 0.32), H - trunk - 30 - rng.uniform(0, 42), rng.uniform(18, 28)))
        else:
            # A workshop with a saw-tooth roof.
            w = rng.uniform(120, 180)
            top = H - rng.uniform(80, 110)
            parts.append(rect(x, top, w, H - top))
            teeth = 4
            for i in range(teeth):
                tx = x + i * w / teeth
                parts.append(poly([(tx, top + 1), (tx, top - 26), (tx + w / teeth, top + 1)]))
        x += w + rng.uniform(-4, 10)
    # Two wind turbines over the roofs.
    for cx, top in ((rng.uniform(300, 520), 170), (rng.uniform(1080, 1320), 120)):
        parts.append(poly([(cx - 5, H), (cx - 2.4, top), (cx + 2.4, top), (cx + 5, H)]))
        parts.append(circle(cx, top, 7))
        turn = rng.uniform(0, 120)
        for blade in range(3):
            a = math.radians(turn + blade * 120)
            parts.append(poly([(cx + math.cos(a + 1.5) * 4, top + math.sin(a + 1.5) * 4), (cx + math.cos(a) * 118, top + math.sin(a) * 118), (cx + math.cos(a - 1.5) * 4, top + math.sin(a - 1.5) * 4)]))
    return parts


def ring(cx: float, cy: float, r: float, width: float) -> str:
    return f'<circle cx="{n(cx)}" cy="{n(cy)}" r="{n(r)}" fill="none" stroke="#000" stroke-width="{n(width)}"/>'


def boardwalk(rng: random.Random) -> list[str]:
    """A shore boardwalk pier (2026-11-30, for Utopia Homes in the Wildwoods): a Ferris wheel, a
    wooden roller coaster on its lattice, a drop tower and a striped tent, on the pier deck."""
    deck = H - 70
    parts: list[str] = [rect(0, deck, W, H - deck)]
    # Ferris wheel: rims, spokes, gondolas, hub and its A-frame legs.
    cx, cy, r = 330, 250, 180
    parts += [ring(cx, cy, r, 9), ring(cx, cy, r - 34, 4), circle(cx, cy, 16)]
    for i in range(18):
        a = math.radians(i * 20)
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
        parts.append(stroke([(cx, cy), (x, y)], 3))
        parts.append(f'<rect x="{n(x - 13)}" y="{n(y + 4)}" width="26" height="20" rx="5"/>')
        parts.append(stroke([(x, y), (x, y + 6)], 3))
    parts += [stroke([(cx, cy), (cx - 120, deck + 2)], 12), stroke([(cx, cy), (cx + 120, deck + 2)], 12), stroke([(cx - 80, deck - 120), (cx + 80, deck - 120)], 6)]
    # A drop tower with its ring of seats.
    tx = 640
    parts += [rect(tx - 9, 70, 18, deck - 70 + 2), rect(tx - 16, 56, 32, 18), rect(tx - 34, 300, 68, 22), poly([(tx - 5, 56), (tx, 26), (tx + 5, 56)])]
    # A striped tent (the stripes are gaps between panels) with a flag.
    for i in range(6):
        left = 520 + i * 26
        parts.append(poly([(left + 2, deck + 1), (left + 2, deck - 70), (left + 24, deck - 70), (left + 24, deck + 1)]))
    parts += [poly([(510, deck - 68), (599, deck - 150), (688, deck - 68)]), rect(597, deck - 190, 4, 44), poly([(601, deck - 190), (630, deck - 180), (601, deck - 170)])]
    # The wooden coaster: a track over two hills, its lattice of posts and braces, and a train.
    def track_y(x: float) -> float:
        first = max(0.0, 1 - ((x - 1040) / 210) ** 2)
        second = max(0.0, 1 - ((x - 1390) / 150) ** 2)
        return deck - 80 - 330 * first - 190 * second
    xs = [760 + i * 8 for i in range(int((1600 - 760) / 8) + 1)]
    track = [(x, track_y(x)) for x in xs]
    parts.append(stroke(track, 9))
    parts.append(stroke([(x, y + 12) for x, y in track], 4))
    posts = [x for x in range(770, 1600, 34)]
    for i, x in enumerate(posts):
        top = track_y(x) + 14
        parts.append(stroke([(x, top), (x, deck + 2)], 4))
        if i + 1 < len(posts):
            nx = posts[i + 1]
            ntop = track_y(nx) + 14
            levels = int((deck - min(top, ntop)) // 60)
            for level in range(levels):
                y1, y2 = deck - level * 60, deck - (level + 1) * 60
                if y2 < max(top, ntop):
                    break
                parts.append(stroke([(x, y1), (nx, y2)], 2))
                parts.append(stroke([(x, y2), (nx, y1)], 2))
                parts.append(stroke([(x, y2), (nx, y2)], 2))
    for car in range(4):
        x = 1000 + car * 30
        y = track_y(x)
        parts.append(f'<rect x="{n(x - 13)}" y="{n(y - 22)}" width="26" height="16" rx="4"/>')
    # Flags along the deck rail.
    for x in range(40, W, 160):
        if 170 < x < 500 or 740 < x:
            parts += [rect(x, deck - 60, 3, 60), poly([(x + 3, deck - 60), (x + 26, deck - 53), (x + 3, deck - 46)])]
    return parts


def beach_houses(rng: random.Random) -> list[str]:
    """Big shore houses (2026-11-30, Utopia Homes): two and three storeys on posts, decks with
    railings and outside stairs, windows cut through, a lifeguard stand and dune grass in front."""
    ground = H - 46
    parts: list[str] = [rect(0, ground, W, H - ground)]
    x = -30.0
    while x < W:
        w = rng.uniform(170, 320)
        storeys = rng.choice([2, 2, 3])
        lift = 34  # the house stands on posts above the sand
        body_top = ground - lift - storeys * 74
        outline = f"M{n(x)} {n(ground - lift)} L{n(x)} {n(body_top)} L{n(x + w)} {n(body_top)} L{n(x + w)} {n(ground - lift)} Z"
        holes = []
        for floor in range(storeys):
            wy = body_top + 18 + floor * 74
            for col in range(int((w - 40) // 46)):
                wx = x + 24 + col * 46
                holes.append(f"M{n(wx)} {n(wy)} h22 v32 h-22 Z")
        parts.append(f'<path fill-rule="evenodd" d="{outline} {" ".join(holes)}"/>')
        # Posts under the house, and the roof (a gable, sometimes a little lookout on top).
        for px in (x + 8, x + w / 2, x + w - 14):
            parts.append(rect(px, ground - lift - 1, 7, lift + 2))
        # Shore rooflines vary: a gable, a hip, or a modern slant (a first draft with only gables
        # and cupolas read as a row of schoolhouses).
        style = rng.choice(["gable", "hip", "slant", "gable"])
        roof = body_top - w * rng.uniform(0.2, 0.3)
        if style == "gable":
            parts.append(poly([(x - 14, body_top + 1), (x + w / 2, roof), (x + w + 14, body_top + 1)]))
        elif style == "hip":
            parts.append(poly([(x - 12, body_top + 1), (x + w * 0.3, roof + 18), (x + w * 0.7, roof + 18), (x + w + 12, body_top + 1)]))
        else:
            low, high = (body_top - 26, roof + 10) if rng.random() < 0.5 else (roof + 10, body_top - 26)
            parts.append(poly([(x - 10, body_top + 1), (x - 10, low), (x + w + 10, high), (x + w + 10, body_top + 1)]))
        if style == "gable" and rng.random() < 0.3:
            cx = x + w / 2
            parts += [rect(cx - 20, roof - 30, 40, 40), poly([(cx - 26, roof - 28), (cx, roof - 50), (cx + 26, roof - 28)])]
        # A deck on one side with its railing, and the stairs down to the sand.
        side = rng.choice([-1, 1])
        deck_y = body_top + 74 * rng.choice([1, 2]) - 6
        dx = x - 70 if side < 0 else x + w
        parts.append(rect(dx, deck_y, 70, 8))
        parts.append(stroke([(dx, deck_y - 26), (dx + 70, deck_y - 26)], 4))
        for post in range(0, 71, 10):
            parts.append(rect(dx + post - 1.5, deck_y - 26, 3, 27))
        parts.append(rect(dx + (4 if side < 0 else 60), deck_y, 6, ground - deck_y))
        foot = dx - 40 if side < 0 else dx + 110
        parts.append(stroke([(dx + (35 if side < 0 else 35), deck_y + 8), (foot, ground)], 7))
        x += w + rng.uniform(110, 170)
    # A lifeguard stand: legs, cross brace, the seat and its rail.
    lx = rng.uniform(560, 900)
    parts += [stroke([(lx - 34, ground), (lx - 14, ground - 120)], 7), stroke([(lx + 34, ground), (lx + 14, ground - 120)], 7), stroke([(lx - 26, ground - 40), (lx + 26, ground - 40)], 5), rect(lx - 24, ground - 132, 48, 14), stroke([(lx - 22, ground - 132), (lx - 22, ground - 170), (lx + 22, ground - 170)], 5)]
    # Dune grass along the front.
    gx = 0.0
    while gx < W:
        for blade in range(rng.randint(3, 6)):
            lean = rng.uniform(-18, 18)
            tall = rng.uniform(26, 60)
            parts.append(stroke([(gx + blade * 4, ground + 2), (gx + blade * 4 + lean, ground - tall)], 3))
        gx += rng.uniform(40, 120)
    return parts


def waves(rng: random.Random) -> list[str]:
    """The ocean coming in (2026-11-30, Utopia Homes): rolling crests that curl over, foam, and gulls
    above. Its solid base melts into whatever comes after."""
    parts: list[str] = []
    # A wave line across the drawing: each crest rises, curls over and drops.
    def band(base: float, height: float, width: tuple[float, float], seed: int) -> str:
        local = random.Random(seed)
        d = f"M0 {n(H)} L0 {n(base)}"
        x = 0.0
        while x < W + 40:
            w = local.uniform(*width)
            h = height * local.uniform(0.7, 1.15)
            # rise to the crest, curl forward, then fall away
            d += (
                f" C{n(x + w * 0.35)} {n(base)} {n(x + w * 0.5)} {n(base - h)} {n(x + w * 0.72)} {n(base - h)}"
                f" C{n(x + w * 0.86)} {n(base - h)} {n(x + w * 0.9)} {n(base - h * 0.62)} {n(x + w * 0.8)} {n(base - h * 0.55)}"
                f" C{n(x + w * 0.9)} {n(base - h * 0.35)} {n(x + w * 0.95)} {n(base)} {n(x + w)} {n(base)}"
            )
            x += w
        return f'<path d="{d} L{n(W + 40)} {n(H)} Z"/>'
    parts.append(band(H - 250, 90, (260, 360), 3))
    parts.append(band(H - 150, 70, (200, 280), 9))
    # Foam: little bubbles riding the crests.
    for _ in range(70):
        parts.append(circle(rng.uniform(0, W), H - 250 - rng.uniform(-10, 70), rng.uniform(2, 6)))
    # Gulls.
    for _ in range(7):
        gx, gy, span = rng.uniform(80, W - 80), rng.uniform(40, 200), rng.uniform(16, 30)
        parts.append(f'<path d="M{n(gx - span)} {n(gy)} Q{n(gx - span / 2)} {n(gy - span * 0.6)} {n(gx)} {n(gy)} Q{n(gx + span / 2)} {n(gy - span * 0.6)} {n(gx + span)} {n(gy)}" fill="none" stroke="#000" stroke-width="4" stroke-linecap="round"/>')
    return parts


ART = {
    "skyline-far": (skyline_far, 11),
    "skyline-near": (skyline_near, 4),
    "crowd": (crowd, 30),
    "hands": (hands, 8),
    "neighborhood": (neighborhood, 21),
    "boardwalk": (boardwalk, 5),
    "beach-houses": (beach_houses, 12),
    "waves": (waves, 7),
}

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (draw, seed) in ART.items():
        (OUT / f"{name}.svg").write_text(svg(draw(random.Random(seed))), encoding="utf-8")
        print(name, (OUT / f"{name}.svg").stat().st_size, "bytes")
