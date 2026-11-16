# The hero's own car (the one called with C) as a 3D model, built from code in Blender (tools/blender/kit.py):
#   python3 tools/blender/hypercar.py           (needs `pip install bpy`; writes assets/models/hypercar.glb)
# An original mid-engined hypercar of our own (after a concept drawn for us): a low nose sunk between two high front fenders that
# carry slim swept headlights, a black teardrop canopy pushed forward, a deep scoop in each door before the swollen rear haunches,
# a ducktail instead of a wing, twin round lamps each side of a black tail over a finned diffuser, dark five-spoke wheels. The size of the game's car (CARS: 4.6 x 2.0 m,
# wheels of 0.38 m at +-0.95, +-1.45), so what one sees is what collides. No skeleton: rigid parts — the body and four wheels, each
# wheel its own object about its own middle (client/views.js CarView spins and steers them). The paint and the glass keep
# materials of their own: the game paints the body the shop's colour and burns it black, and the glass is see-through there.
# Sizes in metres (k = 1); the model looks along -Y, its right is -X.
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit  # noqa: E402  (it brings bpy, and with it mathutils)
from mathutils import Vector  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'models', 'hypercar.glb')
WHEEL_R = 0.38  # m: as client/views.js spins the wheels (speed / 0.38)
WHEELS = {'wheel_FL': (0.95, -1.45), 'wheel_FR': (-0.95, -1.45), 'wheel_RL': (0.95, 1.45), 'wheel_RR': (-0.95, 1.45)}  # x, y (front: -y)
TYRE_W = 0.28  # m


def materials():
    return {
        'paint': kit.mat('paint', 0xC8161E, 0.3),  # (kept by name: the game paints it)
        'glass': kit.mat('glass', 0x1B2530, 0.08),  # (kept by name: the game makes it see-through)
        'black': kit.mat('black', 0x141414, 0.7),
        'carbon': kit.mat('carbon', 0x25282D, 0.45),
        'rubber': kit.mat('rubber', 0x1C1C1E, 0.9),
        'rim': kit.mat('rim', 0x2A2C31, 0.3),
        'well': kit.mat('well', 0x101113, 0.7),
        'light': kit.mat('light', 0xF2F6FF, 0.2),
        'tail': kit.mat('tail', 0xD4141C, 0.3),
    }


def sec(y, z, rx, ry):
    """A section of a part built along the car (-Y is the nose): its middle at height z, half its width rx, half its height ry."""
    return ((0, y, z), rx, ry)


def body(b):
    B = 'body'
    # the tub: low at the nose, a narrow waist at the doors (the scoops), wider again under the engine
    tub = [sec(-2.32, 0.36, 0.55, 0.07), sec(-2.2, 0.42, 0.74, 0.13), sec(-1.9, 0.47, 0.8, 0.2), sec(-1.4, 0.5, 0.8, 0.23),
           sec(-0.95, 0.5, 0.82, 0.26), sec(-0.4, 0.5, 0.78, 0.26), sec(0.2, 0.52, 0.8, 0.28), sec(0.8, 0.56, 0.84, 0.3),
           sec(1.5, 0.58, 0.84, 0.3), sec(2.05, 0.58, 0.8, 0.26), sec(2.3, 0.56, 0.74, 0.2)]
    b.loft(B, 'paint', tub, n=28, square=3.5)
    for s in (1, -1):
        # a front fender standing above the bonnet over each front wheel: the nose sinks between the two
        pod = [((s * 0.7, -2.27, 0.47), 0.18, 0.09), ((s * 0.72, -2.0, 0.58), 0.26, 0.18), ((s * 0.73, -1.45, 0.62), 0.28, 0.22),
               ((s * 0.72, -0.95, 0.58), 0.26, 0.2), ((s * 0.68, -0.6, 0.5), 0.16, 0.12)]
        b.loft(B, 'paint', pod, n=20, square=3.0)
        # a swollen haunch over each rear wheel, rising out of the door behind the scoop
        haunch = [((s * 0.76, -0.15, 0.55), 0.1, 0.1), ((s * 0.76, 0.3, 0.62), 0.27, 0.24), ((s * 0.74, 0.9, 0.66), 0.3, 0.27),
                  ((s * 0.74, 1.5, 0.66), 0.3, 0.27), ((s * 0.72, 2.0, 0.64), 0.28, 0.24), ((s * 0.68, 2.28, 0.62), 0.22, 0.19)]
        b.loft(B, 'paint', haunch, n=20, square=3.0)
        # the scoop: a dark mouth in the door, thin at its front, tall where it meets the haunch
        b.seg(B, 'black', (s * 0.8, -0.55, 0.52), (s * 0.93, 0.3, 0.6), 0.06, 0.05, 0.08, 0.34)
        # the headlights: slim strips swept back up the fenders
        b.seg(B, 'light', (s * 0.5, -2.2, 0.56), (s * 0.9, -1.86, 0.72), 0.05, 0.04)
        # the corner intakes low in the nose
        b.seg(B, 'black', (s * 0.4, -2.26, 0.36), (s * 0.85, -2.1, 0.4), 0.12, 0.14, 0.1, 0.1)
        # the mirrors on stalks out of the doors (bigger than real ones: a thin stalk reads as an antenna)
        b.seg(B, 'black', (s * 0.66, -0.68, 0.78), (s * 0.8, -0.74, 0.85), 0.06, 0.04)
        b.ball(B, 'paint', (s * 0.87, -0.76, 0.87), 0.12, 1.1, 0.75, 0.65, n=12, rings=6)
        # the black sills
        b.seg(B, 'black', (s * 0.82, -0.95, 0.28), (s * 0.85, 1.0, 0.3), 0.1, 0.1)
        # twin round lamps each side of the tail: a lit ring round a dark middle
        for x in (0.5, 0.74):
            c0, c1 = (s * x, 2.26, 0.66), (s * x, 2.36, 0.66)
            b.loft(B, 'tail', [(c0, 0.095, 0.095), (c1, 0.095, 0.095)], n=16, arc=(0, 360), shell=0.028)
            b.loft(B, 'black', [((s * x, 2.25, 0.66), 0.06, 0.06), ((s * x, 2.345, 0.66), 0.06, 0.06)], n=12)
    # the arches: a curved plate round the top of each wheel, standing out of the flank (the rear ones wider)
    for name, (x, y) in WHEELS.items():
        s, rear = (1 if x > 0 else -1), y > 0
        x0, x1 = s * 0.78, s * (1.1 if rear else 1.06)
        r = WHEEL_R + 0.1
        b.loft(B, 'paint', [((x0, y, WHEEL_R), r, r), ((x1, y, WHEEL_R), r, r)], n=14, arc=(-12, 192), shell=0.07)
    # the canopy: one dark glass teardrop pushed forward (a separate roof on it read as a box stuck on top)
    canopy = [sec(-1.08, 0.7, 0.5, 0.02), sec(-0.72, 0.82, 0.58, 0.12), sec(-0.2, 0.93, 0.6, 0.16), sec(0.4, 0.95, 0.56, 0.15),
              sec(1.0, 0.88, 0.45, 0.11), sec(1.65, 0.78, 0.26, 0.05)]
    b.loft(B, 'glass', canopy, n=24, square=2.6)
    # the nose: its black mouth and the splitter under it
    b.seg(B, 'black', (-0.42, -2.31, 0.33), (0.42, -2.31, 0.33), 0.1, 0.12)
    b.seg(B, 'black', (-0.8, -2.2, 0.25), (0.8, -2.2, 0.25), 0.22, 0.035)
    # the tail: a black panel between the lamps, a ducktail lip over it, the diffuser and its fins under it
    b.seg(B, 'black', (-0.36, 2.33, 0.6), (0.36, 2.33, 0.6), 0.06, 0.22)
    b.seg(B, 'paint', (-0.86, 2.24, 0.84), (0.86, 2.24, 0.84), 0.26, 0.05, up=(0, -0.35, 1))
    b.seg(B, 'black', (-0.8, 2.2, 0.36), (0.8, 2.2, 0.36), 0.34, 0.16)
    for x in (-0.6, -0.3, 0, 0.3, 0.6):
        b.seg(B, 'carbon', (x, 2.0, 0.28), (x, 2.4, 0.38), 0.025, 0.14)


def wheels(b):
    for name, (x, y) in WHEELS.items():
        s, c = (1 if x > 0 else -1), Vector((x, y, WHEEL_R))
        h = TYRE_W / 2
        # the tyre: a ring with rounded sidewalls
        b.loft(name, 'rubber', [((x - h, y, WHEEL_R), 0.33, 0.33), ((x - h + 0.025, y, WHEEL_R), WHEEL_R, WHEEL_R),
                                ((x + h - 0.025, y, WHEEL_R), WHEEL_R, WHEEL_R), ((x + h, y, WHEEL_R), 0.33, 0.33)], n=24)
        # the rim on the outer face, just out of the tyre's (its end is a closed disc that hid a rim set into it): a grey well, a
        # bright lip, five spokes and the hub
        face = x + s * (h + 0.012)
        b.loft(name, 'well', [((face - s * 0.012, y, WHEEL_R), 0.27, 0.27), ((face - s * 0.006, y, WHEEL_R), 0.27, 0.27)], n=20)
        b.loft(name, 'rim', [((face - s * 0.012, y, WHEEL_R), 0.3, 0.3), ((face + s * 0.008, y, WHEEL_R), 0.3, 0.3)], n=24,
               arc=(0, 360), shell=0.05)
        for k in range(5):
            a = k * 2 * math.pi / 5
            tip = c + Vector((0, 0.26 * math.cos(a), 0.26 * math.sin(a)))
            b.seg(name, 'rim', Vector((face, y, WHEEL_R)), Vector((face - s * 0.015, tip.y, tip.z)), 0.1, 0.035, 0.07, 0.03, up=(1, 0, 0))
        b.ball(name, 'rim', (face + s * 0.005, y, WHEEL_R), 0.075, 0.45, 1.0, 1.0, n=12, rings=6)


def build():
    kit.reset()
    b = kit.Body(1.0, materials())
    body(b)
    wheels(b)
    origins = {name: (x, y, WHEEL_R) for name, (x, y) in WHEELS.items()}
    kit.make_parts(b, origins, keep=('paint', 'glass'))
    path = kit.export(OUT, {})
    print('wrote', path, len(b.faces), 'faces')


if __name__ == '__main__':
    build()
